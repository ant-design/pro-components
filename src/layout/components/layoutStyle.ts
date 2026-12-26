import type { CSSProperties } from 'react';
import type { GenerateStyle, ProAliasToken } from '../../provider';
import type { SiderMenuToken } from './SiderMenu/style/stylish';

// Only mirror declarations that would otherwise be masked by the inline
// layout defaults. Leave nested selectors and other styles to cssinjs.
export function getLayoutStyle(
  defaults: CSSProperties,
  stylish: GenerateStyle<SiderMenuToken> | undefined,
  token: ProAliasToken,
  baseClassName: string,
  proLayoutCollapsedWidth: number,
): CSSProperties {
  const rules = stylish?.({
    ...token,
    componentCls: `.${baseClassName}.${baseClassName}-stylish`,
    proLayoutCollapsedWidth,
  });
  if (!rules) return defaults;
  const merged = { ...defaults };
  for (const rule of [rules].flat()) {
    if (!rule || typeof rule !== 'object') continue;
    for (const [key, value] of Object.entries(rule)) {
      if (typeof value !== 'string' && typeof value !== 'number') continue;
      if (key === 'background' || key === 'backgroundColor') {
        delete merged.background;
        delete merged.backgroundColor;
      } else if (!Object.prototype.hasOwnProperty.call(defaults, key)) continue;
      Object.assign(merged, { [key]: value });
    }
  }
  return merged;
}
