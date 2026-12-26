import { ConfigProvider, theme as antdTheme } from 'antd';
import { useContext, useMemo } from 'react';
import { createStyleCalc } from './calc';

/**
 * antd's public useToken returns real values in `token` and the CSS-variable
 * view in `cssVar`. Read its internal context from the same antd package copy
 * as the surrounding ConfigProvider to preserve custom prefixes and cssVar: false.
 */
export function useAntdCssVarConfig(
  tokenContext: ReturnType<typeof antdTheme.useToken>,
) {
  const { cssVar } = useContext(antdTheme._internalContext);
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const prefix = cssVar?.prefix ?? getPrefixCls();
  const enabled = cssVar !== undefined;
  return {
    token: enabled ? tokenContext.cssVar : tokenContext.token,
    scope: cssVar?.key,
    prefix: enabled ? prefix : undefined,
  };
}

// Preserve the calculator for consumers of the existing deep import. Style
// registrations read the config directly to share a calculator for the theme.
export function useAntdCssVar(
  tokenContext: ReturnType<typeof antdTheme.useToken>,
) {
  const { token, scope, prefix } = useAntdCssVarConfig(tokenContext);
  const calc = useMemo(() => createStyleCalc(prefix), [prefix]);
  return { token, scope, calc };
}
