import { match } from 'path-to-regexp';
import type { MenuDataItem, MessageDescriptor, Route } from '../typing';

const hasItems = (value: unknown): value is Route[] =>
  Array.isArray(value) && value.length > 0;

export const stripQueryAndHash = (path: string) =>
  path.split('?')[0].split('#')[0];

const isUrl = (path = '') => /^https?:\/\//i.test(path);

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

// Literal routes need only a case-insensitive segment boundary check.
// Keep the dynamic matcher cache bounded across tenant/menu changes.
const patterns = new Map<string, ReturnType<typeof match>>();
export function matchesRoute(pattern: string, pathname: string, end = true) {
  if (/^[a-zA-Z0-9_./-]+$/.test(pattern) && /^\p{ASCII}*$/u.test(pathname)) {
    const path = pathname.toLowerCase();
    const literal = pattern.toLowerCase();
    return (
      path === literal ||
      (end ? path === literal + '/' : path.startsWith(literal + '/'))
    );
  }
  const key = (end ? 'end:' : 'prefix:') + pattern;
  let matcher = patterns.get(key);
  if (!matcher) {
    matcher = match(pattern, { end });
    if (patterns.size >= 2048) patterns.delete(patterns.keys().next().value!);
    patterns.set(key, matcher);
  }
  return Boolean(matcher(pathname));
}

const pathMatches = (pattern: string, pathname: string, end: boolean) => {
  if (!pattern || isUrl(pattern)) return false;
  if (pattern === '/') return pathname === '/';
  try {
    return matchesRoute(pattern, pathname, end);
  } catch {
    const clean = stripQueryAndHash(pattern).replace(/\/\*$/, '');
    return end
      ? pathname === clean
      : pathname === clean || pathname.startsWith(`${clean}/`);
  }
};

class RouteMap extends Map<string, MenuDataItem> {
  override get(pathname: string) {
    const direct = super.get(pathname);
    if (direct) return direct;
    for (const [path, item] of this.entries()) {
      if (pathMatches(path, pathname, true)) return item;
    }
    return undefined;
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
    const paths = patterns.filter((path) => pathMatches(path, url, exact));
    const addLiteral = (key: string) => {
      if (key === '/' && url !== '/') return;
      const matches = literals.get(key);
      if (matches) paths.push(...matches);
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
    paths.sort(
      (a, b) =>
        a.split('/').length - b.split('/').length ||
        order.get(a)! - order.get(b)!,
    );
    const seen = new Set<string>();
    const result: MenuDataItem[] = [];
    for (const path of fullKeys ? paths : paths.slice(-1)) {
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
