import { expect, it, vi } from 'vitest';
import { getFormatMessage } from '../../src/layout/components/SettingDrawer/getFormatMessage';

vi.mock('../../src/utils/isBrowser', () => ({ isBrowser: () => true }));

it('uses the configured drawer locale and falls back for unknown languages and keys', () => {
  const original = localStorage.getItem('umi_locale');
  const format = getFormatMessage();
  const pageStyle = { id: 'app.setting.pagestyle' };
  try {
    localStorage.setItem('umi_locale', 'en-US');
    expect(format(pageStyle)).toBe('Page style setting');
    localStorage.setItem('umi_locale', 'constructor');
    expect(format(pageStyle)).toBe('整体风格设置');
    expect(format({ id: 'missing', defaultMessage: 'Fallback' })).toBe(
      'Fallback',
    );
    expect(format({ id: 'missing' })).toBe('missing');
  } finally {
    if (original === null) localStorage.removeItem('umi_locale');
    else localStorage.setItem('umi_locale', original);
  }
});
