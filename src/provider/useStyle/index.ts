import type { CSSInterpolation, CSSObject } from '@ant-design/cssinjs';
import { StyleContext, useStyleRegister } from '@ant-design/cssinjs';
import { TinyColor } from '@ctrl/tinycolor';
import type { GlobalToken, ThemeConfig } from 'antd';
import { ConfigProvider as AntdConfigProvider, theme as antdTheme } from 'antd';
import type React from 'react';
import {
  useContext,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
} from 'react';
import { ProConfigContext as ProProvider } from '../context';
import type { ProAliasToken } from '../typing/aliasToken';
import { mergeComponentTokens } from '../utils/merge';
import { createStyleCalc } from './calc';
import { useAntdCssVarConfig } from './useAntdCssVar';
export type { ProAliasToken } from '../typing/aliasToken';

// Style tags can be shared by separate cssinjs caches in the same container.
const liveStyleConsumers = new WeakMap<object, Map<string, number>>();

/**
 * 把一个颜色设置一下透明度
 * @example (#fff, 0.5) => rgba(255, 255, 255, 0.5)
 * @param baseColor {string}
 * @param alpha {0-1}
 * @returns rgba {string}
 */
export { setAlpha } from '../utils/setAlpha';

/**
 * 把一个颜色修改一些明度
 * @example (#000, 50) => #808080
 * @param baseColor {string}
 * @param brightness {0-100}
 * @returns hexColor {string}
 */
export const lighten = (baseColor: string, brightness: number) => {
  if (baseColor.includes('var(')) {
    const percentage =
      Math.round(Math.min(100, Math.max(0, brightness)) * 1e6) / 1e6;
    return `color-mix(in srgb, ${baseColor}, white ${percentage}%)`;
  }
  const instance = new TinyColor(baseColor);
  return instance.lighten(brightness).toHexString();
};

export type GenerateStyle<
  ComponentToken extends object = GlobalToken,
  ReturnType = CSSInterpolation,
> = (token: ComponentToken, ...rest: unknown[]) => ReturnType;

export const proTheme = antdTheme;

export type UseStyleResult = {
  wrapSSR: (node: React.ReactElement) => React.ReactElement;
  hashId: string;
};

export const resetComponent = (token: ProAliasToken): CSSObject => ({
  boxSizing: 'border-box',
  margin: 0,
  padding: 0,
  color: token.colorText,
  fontSize: token.fontSize,
  lineHeight: token.lineHeight,
  listStyle: 'none',
  '*, *::before, *::after': {
    boxSizing: 'border-box',
  },
});

export const operationUnit = (token: ProAliasToken): CSSObject => ({
  // FIXME: This use link but is a operation unit. Seems should be a colorPrimary.
  // And Typography use this to generate link style which should not do this.
  color: token.colorLink,
  outline: 'none',
  cursor: 'pointer',
  transition: `color ${token.motionDurationSlow}`,

  '&:focus, &:hover': {
    color: token.colorLinkHover,
  },

  '&:active': {
    color: token.colorLinkActive,
  },
});

const hashString = (input: string): string => {
  let hash = 5381;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
};

const getProTokenKey = (token: ProAliasToken): string => {
  try {
    // ProProvider exposes finalToken instead of useCacheToken token,
    // so build a stable key from Pro token payload directly.
    return hashString(JSON.stringify(token));
  } catch {
    return '';
  }
};

// Keep only the last configuration for each immutable theme token. Nested
// providers may reuse a token with different component overrides or prefixes.
interface StyleTokenEntry {
  components: ThemeConfig['components'];
  antCls: string;
  proComponentsCls: string;
  iconCls: string;
  cssVarPrefix?: string;
  token: ProAliasToken;
  key: string;
}

const styleTokens = new WeakMap<GlobalToken, StyleTokenEntry>();

/**
 * 返回一个只增不减的版本号；每当输入 `key` 变化时递增。
 *
 * 为什么不直接在渲染阶段写 ref：React 并发模式下单次提交可能经历多次渲染，
 * 直接在渲染阶段写 ref 会把版本号推得比预期大。因此这里渲染阶段只读、
 * 把持久化推迟到 commit 阶段的 `useEffect` 里完成。
 */
function useMonotonicVersion(key: string): number {
  const lastKeyRef = useRef<string>('');
  const versionRef = useRef(0);
  // 渲染阶段：只在 key 变化时临时 +1，便于当次渲染拿到新路径。
  if (lastKeyRef.current !== key) {
    versionRef.current += 1;
  }
  useEffect(() => {
    lastKeyRef.current = key;
  }, [key]);
  return versionRef.current;
}

/**
 * 封装了一下 antd 的 useStyle
 * @param componentName {string} 组件的名字
 * @param styleFn {GenerateStyle} 生成样式的函数
 * @returns UseStyleResult
 */
export function useStyle(
  componentName: string,
  styleFn: (token: ProAliasToken) => CSSInterpolation,
): UseStyleResult {
  const {
    token: contextToken,
    styleToken: contextStyleToken,
    hashed,
  } = useContext(ProProvider);

  const tokenContext = antdTheme.useToken();
  const { hashId, theme } = tokenContext;

  const {
    getPrefixCls,
    csp,
    iconPrefixCls,
    theme: antdThemeConfig,
  } = useContext(AntdConfigProvider.ConfigContext);
  // Match antd's zeroRuntime behavior: choose the hook path on the first mount.
  // Changing this flag later requires remounting the styled subtree.
  const zeroRuntime = useMemo(() => !!antdThemeConfig?.zeroRuntime, []);

  const componentTokens = antdThemeConfig?.components;
  const cssVarStyle = useAntdCssVarConfig(tokenContext);
  // Standalone Pro roots need the same variable scope as antd components.
  const rootClassName = [hashed && hashId, cssVarStyle.scope]
    .filter(Boolean)
    .join(' ');
  const base = (contextStyleToken ??
    (contextToken.layout ? contextToken : cssVarStyle.token)) as ProAliasToken;
  const cssVarPrefix = cssVarStyle.prefix;
  const entry = useMemo(() => {
    if (zeroRuntime) return undefined;
    const antCls = `.${getPrefixCls()}`;
    const proComponentsCls = base.proComponentsCls ?? `.${getPrefixCls('pro')}`;
    const iconCls = `.${iconPrefixCls}`;
    const cached = styleTokens.get(base);
    if (
      cached &&
      cached.components === componentTokens &&
      cached.antCls === antCls &&
      cached.proComponentsCls === proComponentsCls &&
      cached.iconCls === iconCls &&
      cached.cssVarPrefix === cssVarPrefix
    ) {
      return cached;
    }

    const token = {
      ...base,
      components: componentTokens
        ? mergeComponentTokens(base.components, componentTokens)
        : base.components,
      proComponentsCls,
      antCls,
      iconCls,
      calc: createStyleCalc(cssVarPrefix),
    };
    const next = {
      components: componentTokens,
      antCls,
      proComponentsCls,
      iconCls,
      cssVarPrefix,
      token,
      key: getProTokenKey(token),
    };
    styleTokens.set(base, next);
    return next;
  }, [
    base,
    componentTokens,
    cssVarPrefix,
    getPrefixCls,
    iconPrefixCls,
    zeroRuntime,
  ]);

  // 让 style path 对 "dark -> light 切回旧 key" 保持单调递增，
  // 避免回到历史 key 时触发 antd cssinjs 的样式顺序错乱。
  const styleKey = entry
    ? [hashId, theme.id, entry.token.themeId, entry.key]
        .filter(Boolean)
        .join('-')
    : '';

  const styleVersion = useMonotonicVersion(styleKey);

  const stylePath = useMemo(
    () => [componentName, styleKey, styleVersion].filter(Boolean),
    [componentName, styleKey, styleVersion],
  );

  const { cache, container, layer: enableLayer } = useContext(StyleContext);

  if (!entry) {
    return {
      wrapSSR: (node: React.ReactElement) => node,
      hashId: rootClassName,
    };
  }

  // The branch above is fixed for this hook instance, as in antd's style hooks.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useStyleRegister(
    {
      theme,
      token: entry.token,
      path: stylePath.map(String),
      nonce: csp?.nonce,
      layer: {
        name: 'antd-pro',
        dependencies: ['antd'],
      },
    },
    () => styleFn({ ...entry.token }),
  );

  // cssinjs drops unused cache entries, but normally leaves their DOM styles
  // behind. Remove only this Pro style once the last mounted consumer releases
  // its cache entry. A microtask also covers a remount in the same React commit.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const cachePath = useMemo(
    () => ['style', '', ...(enableLayer ? ['layer'] : []), ...stylePath],
    [enableLayer, stylePath],
  );
  const styleId = cache.get(cachePath)?.[1]?.[1] as string | undefined;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useInsertionEffect(() => {
    if (!styleId || typeof document === 'undefined') return;
    const root = container ?? document;
    let consumers = liveStyleConsumers.get(root);
    if (!consumers) {
      consumers = new Map();
      liveStyleConsumers.set(root, consumers);
    }
    consumers.set(styleId, (consumers.get(styleId) ?? 0) + 1);
    return () => {
      consumers.set(styleId, (consumers.get(styleId) ?? 1) - 1);
      Promise.resolve().then(() => {
        if (consumers.get(styleId) !== 0 || cache.get(cachePath)) return;
        consumers.delete(styleId);
        root.querySelectorAll('style[data-css-hash]').forEach((style) => {
          if (style.getAttribute('data-css-hash') === styleId) style.remove();
        });
      });
    };
  }, [cache, cachePath, container, styleId]);

  return {
    /**
     * @deprecated v2 起样式通过 `useStyleRegister` 以副作用方式注入，
     * SSR 由 antd 的 `extractStyle` 接管。本函数已退化为身份函数，仅为兼容现存调用点，
     * 下个大版本会从返回值中移除。新代码直接 `return <div className={hashId}>...</div>` 即可。
     */
    wrapSSR: (node: React.ReactElement) => node,
    hashId: rootClassName,
  };
}
