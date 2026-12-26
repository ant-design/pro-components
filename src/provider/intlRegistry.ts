import { intlMap } from './intlMap';

type LocaleDashKey = keyof typeof intlMap;
const intlMapKeys = /* @__PURE__ */ Object.keys(intlMap) as LocaleDashKey[];

/**
 * 根据 antd 的 locale key 找到对应 intl 的 key。
 *
 * 匹配顺序：
 * 1. 完全一致（大小写不敏感）
 * 2. 同语族前缀匹配，例如 `'zh'` → `'zh-CN'`（取 intlMapKeys 中第一个前缀命中的）
 * 3. 兜底 `'zh-CN'`，按需构建未保留中文时取首个选中的语言
 */
export const findIntlKeyByAntdLocaleKey = <T extends string>(
  localeKey?: T,
): T => {
  const input = (localeKey || 'zh-CN').replace(/_/g, '-').toLowerCase();
  const exact = intlMapKeys.find((k) => k.toLowerCase() === input);
  if (exact) return exact as unknown as T;
  const prefix = input.split('-')[0] + '-';
  const prefixHit = intlMapKeys.find((k) => k.toLowerCase().startsWith(prefix));
  const fallback = intlMapKeys.includes('zh-CN') ? 'zh-CN' : intlMapKeys[0];
  return ((prefixHit as string) ?? fallback) as T;
};

export { intlMap, intlMapKeys };
