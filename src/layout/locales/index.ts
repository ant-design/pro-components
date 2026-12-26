import { isBrowser } from '../../utils/isBrowser';
import { locales } from './messages';

type GLocaleWindow = {
  g_locale: keyof typeof locales;
};

export type LocaleType = keyof typeof locales;

export const getLanguage = (): string => {
  // support ssr
  if (!isBrowser()) return 'zh-CN';
  const lang = window.localStorage.getItem('umi_locale');
  return (
    lang || (window as unknown as GLocaleWindow).g_locale || navigator.language
  );
};
export const gLocaleObject = (): Record<string, string> => {
  const gLocale = getLanguage();
  const exact = Object.prototype.hasOwnProperty.call(locales, gLocale)
    ? locales[gLocale as LocaleType]
    : undefined;
  return exact ?? locales['zh-CN'] ?? Object.values(locales)[0] ?? {};
};
