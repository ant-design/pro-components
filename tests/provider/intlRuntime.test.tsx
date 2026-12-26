import { cleanup, render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import frFR from 'antd/locale/fr_FR';
import { useContext } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useFieldIntl } from '../../src/field/internal/useFieldIntl';
import { ProConfigProvider } from '../../src/provider';
import { ProConfigContext } from '../../src/provider/context';
import { defaultIntl } from '../../src/provider/defaultIntl';
import { frFRIntl } from '../../src/provider/intl';
import { getRuntimeIntl } from '../../src/provider/intlRuntime';
import { resolveIntl } from '../../src/provider/utils/config';

afterEach(() => {
  cleanup();
});

describe('on demand locale resources', () => {
  it('reads default messages when a complete locale is unavailable', () => {
    const intl = resolveIntl(undefined, undefined, 'fr-FR');
    expect(intl.getMessage('tableForm.inputPlaceholder', '')).toBe('请输入');
    expect(intl.getMessage('unknown.key', 'Fallback')).toBe('Fallback');
  });

  it('selects the common locales automatically from the antd locale', () => {
    expect(resolveIntl(undefined, undefined, 'zh-CN').locale).toBe('zh_CN');
    expect(resolveIntl(undefined, undefined, 'en-US').locale).toBe('en_US');
    expect(resolveIntl(undefined, undefined, 'EN-GB').locale).toBe('en_GB');
    expect(getRuntimeIntl('en_AU')?.locale).toBe('en_US');
    expect(getRuntimeIntl('zh_HK')).toBeUndefined();
    expect(getRuntimeIntl('constructor')).toBeUndefined();
    expect(resolveIntl(undefined, undefined, 'en').locale).toBe('en_US');
    expect(resolveIntl(undefined, undefined, undefined).locale).toBe('zh_CN');
    expect(
      resolveIntl(undefined, undefined, 'en-US').getMessage(
        'tableToolBar.reload',
        '',
      ),
    ).toBe('Refresh');
  });

  it('does not load a complete locale for other antd locales by default', () => {
    expect(getRuntimeIntl('fr-FR')).toBeUndefined();
    expect(resolveIntl(undefined, undefined, 'fr-FR')).toBe(defaultIntl);
    expect(resolveIntl(undefined, undefined, 'zh-HK')).toBe(defaultIntl);
  });

  it('keeps explicit and parent intl instances ahead of automatic selection', () => {
    expect(resolveIntl(frFRIntl, undefined, 'zh-CN')).toBe(frFRIntl);
    expect(resolveIntl(undefined, frFRIntl, 'zh-CN')).toBe(frFRIntl);
    expect(frFRIntl.getMessage('tableToolBar.reload', '')).toBe('Actualiser');
  });

  it('keeps field messages localized when no complete locale is loaded', () => {
    const ReadIntl = () => {
      const { intl } = useContext(ProConfigContext);
      const fieldIntl = useFieldIntl();
      return (
        <div>
          <span data-testid="provider-locale">{intl?.locale}</span>
          <span data-testid="field-placeholder">
            {fieldIntl.getMessage('tableForm.inputPlaceholder', '')}
          </span>
          <span data-testid="money-symbol">
            {fieldIntl.getMessage('moneySymbol', '')}
          </span>
        </div>
      );
    };

    const { getByTestId } = render(
      <ConfigProvider locale={frFR}>
        <ProConfigProvider>
          <ReadIntl />
        </ProConfigProvider>
      </ConfigProvider>,
    );

    expect(getByTestId('provider-locale').textContent).toBe('default');
    expect(getByTestId('field-placeholder').textContent).toBe(
      'Entrer une valeur',
    );
    expect(getByTestId('money-symbol').textContent).toBe('€');
  });

  it('uses a single explicitly imported locale for the whole subtree', () => {
    const ReadIntl = () => {
      const { intl } = useContext(ProConfigContext);
      const fieldIntl = useFieldIntl();
      return (
        <div>
          <span data-testid="provider-locale">{intl?.locale}</span>
          <span data-testid="reload">
            {intl?.getMessage('tableToolBar.reload', '')}
          </span>
          <span data-testid="field-placeholder">
            {fieldIntl.getMessage('tableForm.inputPlaceholder', '')}
          </span>
        </div>
      );
    };

    const { getByTestId } = render(
      <ConfigProvider locale={frFR}>
        <ProConfigProvider intl={frFRIntl}>
          <ReadIntl />
        </ProConfigProvider>
      </ConfigProvider>,
    );

    expect(getByTestId('provider-locale').textContent).toBe('fr_FR');
    expect(getByTestId('reload').textContent).toBe('Actualiser');
    expect(getByTestId('field-placeholder').textContent).toBe(
      'Entrer une valeur',
    );
  });
});
