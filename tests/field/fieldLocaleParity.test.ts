import { describe, expect, it } from 'vitest';
import {
  fieldIntlMap,
  fieldLocaleMessages,
  findFieldLocaleKey,
  getMoneyIntl,
} from '../../src/field/internal/fieldLocale';
import { findIntlKeyByAntdLocaleKey, intlMap } from '../../src/provider/intl';

describe('field locale subset', () => {
  it('matches every full locale for field messages', () => {
    const keys = Object.keys(fieldLocaleMessages['zh-CN']);
    expect(Object.keys(fieldIntlMap).sort()).toEqual(
      Object.keys(intlMap).sort(),
    );

    for (const [locale, intl] of Object.entries(intlMap)) {
      for (const key of keys) {
        expect(
          fieldIntlMap[locale as keyof typeof fieldIntlMap].getMessage(
            key,
            'fallback',
          ),
        ).toBe(intl.getMessage(key, 'fallback'));
      }
    }
  });

  it('preserves explicit and fallback currencies without pruning', () => {
    const fallback = fieldIntlMap['en-US'];
    expect(getMoneyIntl(fallback, 'fr-FR')).toBe(fieldIntlMap['fr-FR']);
    expect(getMoneyIntl(fallback, 'constructor')).toBe(fallback);
    expect(getMoneyIntl(fallback)).toBe(fallback);
  });

  it('normalizes regional keys and ignores inherited object names', () => {
    expect(findFieldLocaleKey('EN_gb')).toBe('en-GB');
    expect(findFieldLocaleKey('zh-HK')).toBe('zh-HK');
    expect(findFieldLocaleKey('en-AU')).toBe('en-US');
    expect(findFieldLocaleKey('constructor')).toBe('zh-CN');
  });

  it('uses the same locale fallback for language prefixes', () => {
    for (const language of ['en', 'zh', 'fr', 'pt', 'unknown']) {
      expect(findFieldLocaleKey(language)).toBe(
        findIntlKeyByAntdLocaleKey(language),
      );
    }
  });
});
