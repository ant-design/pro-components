import { match, parse, type Token } from 'path-to-regexp';
import type { MenuDataItem, MessageDescriptor, Route } from '../typing';

const hasItems = (value: unknown): value is Route[] =>
  Array.isArray(value) && value.length > 0;

export const stripQueryAndHash = (path: string) =>
  path.split('?')[0].split('#')[0];

export const isUrl = (path = '') => /^https?:\/\//i.test(path);

const mergePath = (path = '', parentPath = '/') => {
  if (isUrl(path) || path.startsWith('/')) return path;
  if (path.endsWith('/*')) path = path.slice(0, -1);
  return `${parentPath}/${path}`.replace(/\/{2,}/g, '/');
};

const stableKey = (
  item: Route,
  path: string,
  index: number,
  parent: MenuDataItem,
) =>
  item.key ||
  (path && path !== '/'
    ? stripQueryAndHash(path)
    : `route-${String(parent.key || parent.path || 'root')}-${index}`);

const formatRoutes = (
  routes: readonly Route[],
  locale: boolean,
  formatMessage?: (message: MessageDescriptor) => string,
  parent: MenuDataItem = { path: '/' },
  parentName = 'menu',
): MenuDataItem[] =>
  routes.flatMap((source, index) => {
    if (!source) return [];
    const menuConfig = source.menu === false ? false : source.menu || {};
    const children = source.children || source.routes || [];
    const flatMenu =
      source.flatMenu || (menuConfig !== false && menuConfig.flatMenu);
    if (menuConfig === false && !flatMenu) return [];
    if (
      !hasItems(children) &&
      !source.path &&
      !source.originPath &&
      !source.layout
    ) {
      return [];
    }
    if (source.redirect && !hasItems(children)) return [];

    const path = mergePath(source.path || source.originPath || '', parent.path);
    const configuredName =
      menuConfig === false ? source.name : (menuConfig.name ?? source.name);
    const localeKey =
      source.locale === false || !configuredName
        ? false
        : source.locale || `${parentName}.${configuredName}`;
    const name =
      locale !== false && localeKey && formatMessage
        ? formatMessage({ id: localeKey, defaultMessage: configuredName })
        : configuredName;
    const parentKeys = new Set<string>([
      ...(parent.pro_layout_parentKeys || []),
      ...(source.parentKeys || []),
    ]);
    if (parent.key && parent.key !== '/') parentKeys.add(parent.key);

    const {
      pro_layout_parentKeys: _parentKeys,
      children: _parentChildren,
      icon: _parentIcon,
      flatMenu: _parentFlatMenu,
      routes: _parentRoutes,
      ...restParent
    } = parent;
    const item: MenuDataItem = {
      ...restParent,
      ...source,
      ...(menuConfig === false ? {} : menuConfig),
      children: undefined,
      menu: undefined,
      routes: undefined,
      path: path === '*' || path === '/*' ? '.' : path,
      locale: localeKey,
      key: stableKey(source, path, index, parent),
      pro_layout_parentKeys: [...parentKeys],
    };
    delete item.menu;
    delete item.routes;
    if (name && !source.unaccessible) item.name = name;
    else delete item.name;

    if (
      hasItems(children) &&
      !(menuConfig !== false && menuConfig.hideChildren) &&
      !source.hideChildren
    ) {
      const formattedChildren = formatRoutes(
        children,
        locale,
        formatMessage,
        item,
        typeof localeKey === 'string' ? localeKey : '',
      );
      if (formattedChildren.length) item.children = formattedChildren;
    } else {
      delete item.children;
    }

    if (flatMenu) return item.children || [];
    return [item];
  });

const filterMenuData = (menuData: readonly MenuDataItem[]): MenuDataItem[] =>
  menuData.flatMap((item) => {
    const children = item.children ? filterMenuData(item.children) : undefined;
    if (item.hideInMenu || item.redirect || (!item.name && !children?.length)) {
      return [];
    }
    const next = { ...item };
    if (children?.length && !item.hideChildrenInMenu) next.children = children;
    else delete next.children;
    return [next];
  });

const trimTrailingSlashes = (path: string) => {
  let end = path.length;
  while (end > 1 && path.charCodeAt(end - 1) === 47) end -= 1;
  return end === path.length ? path : path.slice(0, end);
};

const pathDepth = (path: string) => {
  const normalized = trimTrailingSlashes(path);
  return normalized === '/' ? 0 : normalized.split('/').length - 1;
};

// Literal routes need only a case-insensitive segment boundary check.
// Keep the dynamic matcher cache bounded across tenant/menu changes.
const patterns = new Map<string, ReturnType<typeof match>>();
const getMatchedDepth = (
  pattern: string,
  pathname: string,
  end = true,
): number | undefined => {
  if (/^[a-zA-Z0-9_./-]+$/.test(pattern) && /^\p{ASCII}*$/u.test(pathname)) {
    const path = pathname.toLowerCase();
    const literal = pattern.toLowerCase();
    if (
      path === literal ||
      (end ? path === literal + '/' : path.startsWith(literal + '/'))
    ) {
      return pathDepth(pattern);
    }
    return undefined;
  }
  const key = (end ? 'end:' : 'prefix:') + pattern;
  let matcher = patterns.get(key);
  if (!matcher) {
    matcher = match(pattern, { end });
    if (patterns.size >= 2048) patterns.delete(patterns.keys().next().value!);
    patterns.set(key, matcher);
  }
  const matched = matcher(pathname);
  if (!matched) return undefined;
  // Exclude extra path segments swallowed by wildcard params so a catch-all
  // like /*rest does not outrank a deeper static prefix like /users/list.
  let extra = 0;
  for (const value of Object.values(matched.params)) {
    if (!Array.isArray(value)) continue;
    let len = value.length;
    if (matched.path.endsWith('/')) {
      while (len > 0 && value[len - 1] === '') len -= 1;
    }
    if (len > 1) extra += len - 1;
  }
  return Math.max(0, pathDepth(matched.path) - extra);
};

export function matchesRoute(pattern: string, pathname: string, end = true) {
  return getMatchedDepth(pattern, pathname, end) !== undefined;
}

const matchDepth = (
  pattern: string,
  pathname: string,
  end: boolean,
): number | undefined => {
  if (!pattern || isUrl(pattern)) return undefined;
  if (pattern === '/') return pathname === '/' ? 0 : undefined;
  try {
    return getMatchedDepth(pattern, pathname, end);
  } catch {
    const stripped = stripQueryAndHash(pattern);
    const clean = stripped.replace(/\/\*$/, '');
    const matched = end
      ? pathname === clean
      : pathname === clean || pathname.startsWith(`${clean}/`);
    if (!matched) return undefined;
    return clean !== stripped
      ? Math.min(pathDepth(stripped), pathDepth(pathname))
      : pathDepth(clean);
  }
};

const pathMatches = (pattern: string, pathname: string, end: boolean) =>
  matchDepth(pattern, pathname, end) !== undefined;

// Specificity vector: [isStatic, ...segmentScores]
// isStatic: 1 for pure static literal routes (no params, wildcards, or groups),
//           0 otherwise so an exact static route always beats an optional-group
//           route even when an optional prefix is omitted (e.g. /abar vs /a{/foo}bar).
// Per-segment specificity scores:
// 5 = required literal, 4 = required literal with optional literal suffix/part,
// 3 = required param, 2 = absent tail segment, 1 = optional segment,
// 0 = wildcard segment.
const specificityCache = new Map<string, readonly number[]>();

const getPathSpecificity = (pattern: string): readonly number[] => {
  const normalized = trimTrailingSlashes(pattern);
  if (!/[:*{}\\]/.test(normalized)) {
    return [1, ...normalized.split('/').map(() => 5)];
  }
  const cached = specificityCache.get(normalized);
  if (cached) return cached;

  let scores: number[];
  try {
    const { tokens } = parse(normalized);
    scores = [tokens.every((token) => token.type === 'text') ? 1 : 0];
    let optionalSegment = false;
    let hasRequiredText = false;
    let hasOptionalText = false;
    let hasRequiredParam = false;
    let hasOptionalParam = false;
    let hasWildcard = false;

    const finalize = () => {
      if (hasWildcard) return 0;
      if (optionalSegment && !hasRequiredText && !hasRequiredParam) return 1;
      if (hasRequiredParam) return 3;
      if (hasOptionalParam) return hasRequiredText ? 3 : 1;
      if (hasOptionalText || optionalSegment) return hasRequiredText ? 4 : 1;
      return 5;
    };

    const reset = (inGroup: boolean) => {
      optionalSegment = inGroup;
      hasRequiredText = false;
      hasOptionalText = false;
      hasRequiredParam = false;
      hasOptionalParam = false;
      hasWildcard = false;
    };

    const walk = (list: readonly Token[], inGroup: boolean) => {
      for (const token of list) {
        switch (token.type) {
          case 'text': {
            const parts = token.value.split('/');
            for (let i = 0; i < parts.length; i++) {
              if (i > 0) {
                scores.push(finalize());
                reset(inGroup);
              }
              if (parts[i].length > 0) {
                if (inGroup) hasOptionalText = true;
                else hasRequiredText = true;
              }
            }
            break;
          }
          case 'wildcard':
            hasWildcard = true;
            break;
          case 'param':
            if (inGroup) hasOptionalParam = true;
            else hasRequiredParam = true;
            break;
          case 'group':
            walk(token.tokens, true);
            break;
        }
      }
    };
    walk(tokens, false);
    scores.push(finalize());
  } catch {
    scores = [
      0,
      ...normalized
        .split('/')
        .map((segment) => (segment.includes('*') ? 0 : 5)),
    ];
  }

  if (specificityCache.size >= 2048) {
    specificityCache.delete(specificityCache.keys().next().value!);
  }
  specificityCache.set(normalized, scores);
  return scores;
};

// Negative when `a` is less specific than `b` (segment by segment).
export const compareSpecificity = (a: string, b: string) => {
  const aScores = getPathSpecificity(a);
  const bScores = getPathSpecificity(b);
  const length = Math.max(aScores.length, bScores.length);
  for (let i = 0; i < length; i++) {
    const diff = (aScores[i] ?? 2) - (bScores[i] ?? 2);
    if (diff) return diff;
  }
  return 0;
};

export class RouteMap extends Map<string, MenuDataItem> {
  override get(pathname: string) {
    const direct = super.get(pathname);
    if (direct) return direct;
    let best: MenuDataItem | undefined;
    let bestPath = '';
    for (const [path, item] of this.entries()) {
      if (!pathMatches(path, pathname, true)) continue;
      if (!best || compareSpecificity(path, bestPath) > 0) {
        best = item;
        bestPath = path;
      }
    }
    return best;
  }
}

const flatten = (
  menuData: readonly MenuDataItem[],
  result = new Map<string, MenuDataItem>(),
) => {
  menuData.forEach((item) => {
    if (item.path) result.set(stripQueryAndHash(item.path), item);
    if (item.children) flatten(item.children, result);
  });
  return result;
};

export const transformRoute = (
  routes: readonly Route[],
  locale: boolean,
  formatMessage?: (message: MessageDescriptor) => string,
) => {
  const originalMenuData = formatRoutes(routes, locale, formatMessage);
  const breadcrumb = new RouteMap();
  flatten(originalMenuData, breadcrumb);
  const menuData = filterMenuData(originalMenuData);
  return { menuData, breadcrumb };
};

// Own these indexes for the lifetime of one menu, independently of navigation.
export function createMenuMatcher(menuData: readonly MenuDataItem[]) {
  const flatMenus = flatten(menuData);
  const byKey = new Map<string | undefined, MenuDataItem>();
  const literals = new Map<string, string[]>();
  const patterns: string[] = [];
  const order = new Map<string, number>();
  for (const [path, item] of flatMenus) {
    if (!byKey.has(item.key)) byKey.set(item.key, item);
    order.set(path, order.size);
    if (!/^\/[a-zA-Z0-9_./-]*$/.test(path)) {
      patterns.push(path);
      continue;
    }
    const key = path.toLowerCase();
    const group = literals.get(key);
    if (group) group.push(path);
    else literals.set(key, [path]);
  }

  return (pathname: string, fullKeys = false, exact = false) => {
    const url = pathname || '/';
    const matchedDepth = new Map<string, number>();
    const paths: string[] = [];
    for (const path of patterns) {
      const depth = matchDepth(path, url, exact);
      if (depth !== undefined) {
        paths.push(path);
        matchedDepth.set(path, depth);
      }
    }
    const addLiteral = (key: string) => {
      if (key === '/' && url !== '/') return;
      const matches = literals.get(key);
      if (!matches) return;
      const depth = pathDepth(key);
      for (const path of matches) {
        paths.push(path);
        matchedDepth.set(path, depth);
      }
    };
    // Only ASCII case folding is valid for indexed literal paths. Non-ASCII
    // segments can still have matching ASCII parent routes.
    const normalized = url.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
    addLiteral(normalized);
    if (exact) {
      if (normalized.endsWith('/')) addLiteral(normalized.slice(0, -1));
    } else {
      for (
        let i = normalized.indexOf('/', 1);
        i !== -1;
        i = normalized.indexOf('/', i + 1)
      ) {
        addLiteral(normalized.slice(0, i));
      }
    }
    // Ancestors first (shallower matched depth first); at the same matched
    // depth the least specific match comes first so the most specific one ends
    // up last (it becomes currentMenu), with menu order only as final tiebreak.
    paths.sort(
      (a, b) =>
        matchedDepth.get(a)! - matchedDepth.get(b)! ||
        compareSpecificity(a, b) ||
        order.get(a)! - order.get(b)!,
    );
    // Drop less specific matches at a matched depth that has a more specific
    // one: a dynamic/optional sibling matching the same path depth must not
    // stay selected next to the static route that won. `paths` is already
    // sorted by (matchedDepth, specificity), so the last entry at each depth
    // is the most specific.
    const bestByDepth = new Map<number, string>();
    for (const path of paths) {
      bestByDepth.set(matchedDepth.get(path)!, path);
    }
    const specificPaths = paths.filter(
      (path) =>
        compareSpecificity(path, bestByDepth.get(matchedDepth.get(path)!)!) ===
        0,
    );
    const seen = new Set<string>();
    const result: MenuDataItem[] = [];
    for (const path of fullKeys ? specificPaths : specificPaths.slice(-1)) {
      const item = flatMenus.get(path)!;
      for (const key of [...(item.pro_layout_parentKeys || []), item.key]) {
        const entry = byKey.get(key);
        if (!entry) continue;
        const id = String(entry.key || entry.path || '');
        if (!seen.has(id)) {
          seen.add(id);
          result.push(entry);
        }
      }
    }
    return result;
  };
}

export const getMatchMenu = (
  pathname: string,
  menuData: readonly MenuDataItem[],
  fullKeys = false,
  exact = false,
) => createMenuMatcher(menuData)(pathname, fullKeys, exact);
