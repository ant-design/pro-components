import {
  ProCard,
  ProConfigProvider,
  ProForm,
  ProLayout,
  ProTable,
  useStyle,
} from '@ant-design/pro-components';
import { fireEvent, render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import { describe, expect, it } from 'vitest';
import { extractProStyle } from '../../src/static-style-extract';

const Styled = () => {
  useStyle('ProZeroRuntimeTest', () => ({
    '.pro-zero-runtime-test': { color: 'red' },
  }));
  return <div className="pro-zero-runtime-test">content</div>;
};

const App = ({ zeroRuntime }: { zeroRuntime: boolean }) => (
  <ConfigProvider theme={{ hashed: false, zeroRuntime }}>
    <ProConfigProvider>
      <Styled />
    </ProConfigProvider>
  </ConfigProvider>
);

describe('Pro zeroRuntime', () => {
  it('keeps fixed layout dimensions and scroll colors in static mode', () => {
    const target = document.createElement('div');
    const view = render(
      <ConfigProvider
        getTargetContainer={() => target}
        theme={{ zeroRuntime: true }}
      >
        <ProLayout
          layout="mix"
          fixSiderbar
          collapsed={false}
          disableMobile
          route={{ routes: [{ path: '/', name: 'Home' }] }}
          token={{
            header: {
              heightLayoutHeader: 68,
              colorBgHeader: '#2f54eb',
              colorBgScrollHeader: '#123456',
            },
          }}
        />
      </ConfigProvider>,
    );
    const header = view.getByTestId('pro-layout-header');
    const sider = view.getByTestId('pro-layout-sider');
    expect(header.style.height).toBe('68px');
    expect(header.style.lineHeight).toBe('68px');
    expect(sider.style.position).toBe('fixed');
    expect(sider.style.insetBlockStart).toBe('68px');
    const initial = header.style.backgroundColor;
    expect(initial).toBeTruthy();
    target.scrollTop = 90;
    fireEvent.scroll(target);
    const scrolled = header.style.backgroundColor;
    expect(scrolled).not.toBe(initial);
    target.scrollTop = 100;
    fireEvent.scroll(target);
    expect(header.style.backgroundColor).toBe(scrolled);
    target.scrollTop = 0;
    fireEvent.scroll(target);
    expect(header.style.backgroundColor).toBe(initial);
    view.unmount();
  });

  it('keeps non-fixed siders in flow and offsets fixed side layouts from the top', () => {
    const layout = (fixed: boolean) => (
      <ConfigProvider theme={{ zeroRuntime: true }}>
        <ProLayout
          layout="side"
          fixSiderbar={fixed}
          disableMobile
          route={{ routes: [{ path: '/', name: 'Home' }] }}
        />
      </ConfigProvider>
    );
    const view = render(layout(false));
    const sider = () => view.getByTestId('pro-layout-sider').style;
    expect(sider().position).toBe('');
    expect(sider().insetBlockStart).toBe('');
    view.rerender(layout(true));
    expect(sider().position).toBe('fixed');
    expect(sider().height).toBe('100%');
    view.unmount();
  });

  it('keeps stylish overrides alongside the fixed layout defaults', () => {
    const view = render(
      <ConfigProvider theme={{ zeroRuntime: true }}>
        <ProLayout
          layout="mix"
          disableMobile
          fixSiderbar
          token={{ header: { heightLayoutHeader: 0 } }}
          stylish={{
            header: () => ({ background: 'red', padding: 8, opacity: 0.9 }),
            sider: () => ({ backgroundColor: 'blue', height: '80%' }),
          }}
          route={{ routes: [{ path: '/', name: 'Home' }] }}
        />
      </ConfigProvider>,
    );
    const header = view.getByTestId('pro-layout-header');
    const sider = view.getByTestId('pro-layout-sider');
    expect(header.style.height).toBe('56px');
    expect(header.style.background).toBe('red');
    expect(header.style.padding).toBe('8px');
    expect(sider.style.height).toBe('80%');
    expect(sider.style.backgroundColor).toBe('blue');
    expect(sider.style.insetBlockStart).toBe('56px');
    expect(sider.style.position).toBe('fixed');
    view.unmount();
  });

  it('sizes the static top navigation menu from the header token', () => {
    const view = render(
      <ConfigProvider
        theme={{ zeroRuntime: true }}
        menu={{
          classNames: { root: 'parent-menu' },
          styles: () => ({ root: { opacity: 0.75 } }),
        }}
      >
        <ProLayout
          layout="top"
          menuProps={{ classNames: () => ({ popup: 'custom-popup' }) }}
          disableMobile
          token={{ header: { heightLayoutHeader: 68 } }}
          route={{ routes: [{ path: '/', name: 'Home' }] }}
        />
      </ConfigProvider>,
    );
    const menu = view.container.querySelector<HTMLElement>(
      '.ant-pro-top-nav-header-menu',
    );
    expect(
      menu?.querySelector<HTMLElement>('.parent-menu')?.style.opacity,
    ).toBe('0.75');
    expect(menu?.style.lineHeight).toBe('56px');
    view.unmount();
  });

  it('does not inject Pro styles at runtime', () => {
    const view = render(<App zeroRuntime />);
    expect(view.container.querySelector('.pro-zero-runtime-test')).toBeTruthy();
    expect(
      Array.from(document.querySelectorAll('style[data-css-hash]')).some(
        (style) => style.textContent?.includes('.pro-zero-runtime-test'),
      ),
    ).toBe(false);
    view.unmount();
  });

  it('allows Pro styles to be extracted at build time', () => {
    expect(extractProStyle(<App zeroRuntime={false} />)).toContain(
      '.pro-zero-runtime-test',
    );
    expect(extractProStyle(<App zeroRuntime />)).not.toContain(
      '.pro-zero-runtime-test',
    );
  });

  it('extracts styles from a real Pro component', () => {
    const css = extractProStyle(
      <ConfigProvider theme={{ hashed: false }}>
        <ProCard title="Example">Content</ProCard>
      </ConfigProvider>,
    );
    expect(css).toContain('.ant-pro-card');
  });

  it('includes custom theme CSS variables for the first paint', () => {
    const css = extractProStyle(
      <ConfigProvider
        theme={{ hashed: false, token: { colorPrimary: '#123456' } }}
      >
        <ProCard title="Example">Content</ProCard>
      </ConfigProvider>,
    );
    expect(css).toContain('--ant-color-primary:#123456');
  });

  it('extracts Layout, Form, and Table styles', () => {
    const css = extractProStyle(
      <ConfigProvider theme={{ hashed: false }}>
        <>
          <ProLayout
            route={{ routes: [{ path: '/', name: 'Home' }] }}
            location={{ pathname: '/' }}
          >
            Content
          </ProLayout>
          <ProForm submitter={false} />
          <ProTable
            columns={[{ dataIndex: 'name', title: 'Name' }]}
            dataSource={[]}
            pagination={false}
          />
        </>
      </ConfigProvider>,
    );
    expect(css).toContain('.ant-pro-layout');
    expect(css).toContain('.ant-pro-form');
    expect(css).toContain('.ant-pro-table');
  });

  it('uses CSS variables and color-mix for theme-dependent Pro styles', () => {
    const css = extractProStyle(
      <ConfigProvider theme={{ hashed: false, cssVar: {} }}>
        <ProConfigProvider>
          <ProLayout location={{ pathname: '/' }}>
            <ProTable
              columns={[{ dataIndex: 'name', title: 'Name' }]}
              dataSource={[]}
              pagination={false}
            />
          </ProLayout>
        </ProConfigProvider>
      </ConfigProvider>,
    );
    expect(css).toMatch(
      /\.ant-pro-layout-bg-list\{[^}]*var\(--ant-color-bg-container\)/,
    );
    expect(css).toMatch(
      /\.ant-pro-table-search\{[^}]*var\(--ant-color-bg-container\)/,
    );
    expect(css).toContain('color-mix(in srgb, var(--ant-color-text-base)');
    expect(css).not.toMatch(/NaN|undefined|\[object Object\]|var\([^)]*\)px/);
  });

  it('follows the antd 6 default CSS variable mode', () => {
    const css = extractProStyle(
      <ConfigProvider theme={{ hashed: false }}>
        <ProCard title="Example">Content</ProCard>
      </ConfigProvider>,
    );
    expect(css).toContain('--ant-color-primary:#1677ff');
    expect(css).toMatch(
      /\.ant-pro-card\.ant-pro-card-legacy\{[^}]*background-color:var\(--ant-color-bg-container\)/,
    );
  });

  it('uses the configured class and CSS variable prefixes', () => {
    const css = extractProStyle(
      <ConfigProvider
        prefixCls="topiam"
        theme={{ hashed: false, cssVar: { prefix: 'topiam' } }}
      >
        <ProConfigProvider>
          <ProTable
            columns={[{ dataIndex: 'name', title: 'Name' }]}
            dataSource={[]}
            pagination={false}
          />
        </ProConfigProvider>
      </ConfigProvider>,
    );
    expect(css).toContain('.topiam-pro-table-search');
    expect(css).toContain('var(--topiam-color-bg-container)');
    expect(css).not.toContain('.ant-pro-');
    expect(css).not.toContain('var(--ant-');
  });
});
