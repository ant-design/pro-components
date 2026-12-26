import { ProLayout } from '@ant-design/pro-components';
import { act, cleanup, render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { afterEach, describe, expect, it } from 'vitest';
import defaultProps from './defaultProps';

afterEach(cleanup);

describe('navTheme realDark (#9168)', () => {
  it('replaces the layout background on repeated theme changes (#9757)', async () => {
    const layout = (navTheme: 'light' | 'realDark') => (
      <ConfigProvider theme={{ hashed: false }}>
        <ProLayout navTheme={navTheme} layout="top" />
      </ConfigProvider>
    );
    const styles = () =>
      Array.from(document.head.querySelectorAll('style[data-css-hash]')).filter(
        (style) => style.textContent?.includes('.ant-pro-layout-bg-list'),
      );
    const view = render(layout('light'));
    expect(styles()).toHaveLength(1);
    const background = () => {
      const element = view.container.querySelector('.ant-pro-layout-bg-list')!;
      return getComputedStyle(element).getPropertyValue(
        '--ant-color-bg-container',
      );
    };
    const light = background();
    expect(light).toBeTruthy();
    for (const theme of ['realDark', 'light', 'realDark', 'light'] as const) {
      await act(async () => view.rerender(layout(theme)));
      expect(styles()).toHaveLength(1);
      expect(styles()[0].textContent).toContain(
        'var(--ant-color-bg-container)',
      );
      expect(background()).toBeTruthy();
      expect(background() === light).toBe(theme === 'light');
    }
  });

  it('applies the dark menu theme', async () => {
    const html = render(
      <ProLayout {...defaultProps} navTheme="realDark">
        welcome
      </ProLayout>,
    );

    await html.findAllByText('welcome');
    expect(html.baseElement.querySelector('.ant-menu-dark')).toBeTruthy();
  });

  it('keeps the menu light by default', async () => {
    const html = render(
      <ProLayout {...defaultProps} navTheme="light">
        welcome
      </ProLayout>,
    );

    await html.findAllByText('welcome');
    expect(html.baseElement.querySelector('.ant-menu-dark')).toBeNull();
  });
});
