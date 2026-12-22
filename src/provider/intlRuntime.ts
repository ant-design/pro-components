import type { IntlType } from './intlCore';
import { createIntl } from './intlCore';
import enGB from './locale/en_GB';
import enUS from './locale/en_US';
import itIT from './locale/it_IT';
import koKR from './locale/ko_KR';
import ruRU from './locale/ru_RU';
import zhCN from './locale/zh_CN';
import zhTW from './locale/zh_TW';

/**
 * Locales that the default entry can select automatically from the
 * surrounding antd locale. Keeping this set small stops the provider,
 * table, form and layout entries from bundling every translated message
 * object. Applications that need another complete locale can import that
 * single intl instance from `@ant-design/pro-components/locale` and pass
 * it to `ProConfigProvider` through the `intl` prop. A named import from
 * that entry is tree shaken, so the other locales stay out of the bundle.
 *
 * Returning `undefined` for other locales is deliberate. The caller then
 * keeps the default intl, which lets field components keep using their
 * small per locale message snapshot instead of falling back to Chinese
 * field placeholders and money symbols.
 */
const runtimeIntlMap: Record<string, IntlType> = {
  'zh-CN': createIntl('zh_CN', zhCN),
  'zh-TW': createIntl('zh_TW', zhTW),
  'en-US': createIntl('en_US', enUS),
  'en-GB': createIntl('en_GB', enGB),
  'it-IT': createIntl('it_IT', itIT),
  'ko-KR': createIntl('ko_KR', koKR),
  'ru-RU': createIntl('ru_RU', ruRU),
};

const preferredPrefix: Record<string, string> = {
  en: 'en-US',
  it: 'it-IT',
  ko: 'ko-KR',
  ru: 'ru-RU',
  zh: 'zh-CN',
};

export const getRuntimeIntl = (locale?: string): IntlType | undefined => {
  if (!locale) return runtimeIntlMap['zh-CN'];
  const normalized = locale.replace(/_/g, '-').toLowerCase();
  const exactKey = Object.keys(runtimeIntlMap).find(
    (key) => key.toLowerCase() === normalized,
  );
  if (exactKey) return runtimeIntlMap[exactKey];

  if (!normalized.includes('-')) {
    const preferredKey = preferredPrefix[normalized];
    if (preferredKey) return runtimeIntlMap[preferredKey];
  }
  return undefined;
};

export const zhCNIntlRuntime = runtimeIntlMap['zh-CN'];
