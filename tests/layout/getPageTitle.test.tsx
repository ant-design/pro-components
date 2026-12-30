import { getPageTitle } from '@ant-design/pro-components';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { transformRoute } from '../../src/layout/utils/routeUtils';

const pageProps = {
  pathname: '/welcome',
  location: { pathname: '/welcome' },
  logo: 'https://gw.alipayobjects.com/zos/antfincdn/PmY%24TNNDBI/logo.svg',
  layout: 'side',
  contentWidth: 'Fixed',
  fixedHeader: false,
  fixSiderbar: false,
  menu: { locale: true },
  title: 'Ant Design Pro',
  iconfontUrl: '',
  colorPrimary: '#1677FF',
  prefixCls: 'ant-pro',
  siderWidth: 208,
  breadcrumb: {
    '/welcome/welcome': {
      path: '/welcome/welcome',
      name: 'two',
      locale: 'menu.welcome.one.two',
      key: '/welcome/welcome',

      exact: true,
      pro_layout_parentKeys: [
        '/564f79ec010d02670f2cd38274f84017d6ddf17759857629a1399aed6bb20925',
        '/welcome',
      ],
    },
    '/welcome': {
      path: '/welcome',
      name: 'one',
      locale: 'menu.welcome.one',
      key: '/welcome',
      routes: [
        {
          path: '/welcome/welcome',
          name: 'two',
          locale: 'menu.welcome.one.two',
          key: '/welcome/welcome',

          exact: true,
          pro_layout_parentKeys: [
            '/564f79ec010d02670f2cd38274f84017d6ddf17759857629a1399aed6bb20925',
            '/welcome',
          ],
        },
      ],
      pro_layout_parentKeys: [
        '/564f79ec010d02670f2cd38274f84017d6ddf17759857629a1399aed6bb20925',
      ],
    },
    '/': {
      path: '/',
      name: 'welcome',
      routes: [
        {
          path: '/welcome',
          name: 'one',
          locale: 'menu.welcome.one',
          key: '/welcome',
          routes: [
            {
              path: '/welcome/welcome',
              name: 'two',
              locale: 'menu.welcome.one.two',
              key: '/welcome/welcome',
              exact: true,
              pro_layout_parentKeys: [
                '/564f79ec010d02670f2cd38274f84017d6ddf17759857629a1399aed6bb20925',
                '/welcome',
              ],
            },
          ],
          pro_layout_parentKeys: [
            '/564f79ec010d02670f2cd38274f84017d6ddf17759857629a1399aed6bb20925',
          ],
        },
      ],
      locale: 'menu.welcome',
      key: '/564f79ec010d02670f2cd38274f84017d6ddf17759857629a1399aed6bb20925',
      pro_layout_parentKeys: [],
    },
    '/demo': {
      path: '/demo',
      name: 'demo',
      locale: 'menu.demo',
      key: '/demo',
      pro_layout_parentKeys: [],
    },
  },
  breadcrumbMap: new Map(),
};

afterEach(() => {
  cleanup();
});

describe('getPageTitle', () => {
  it('🗒️ base', () => {
    const title = getPageTitle(pageProps);
    expect(title).toBe('one - Ant Design Pro');
  });

  it('🗒️ base ignoreTitle', () => {
    const title = getPageTitle(pageProps, true);
    expect(title).toBe('one');
  });

  it('🗒️ title=false', () => {
    const title = getPageTitle({
      ...pageProps,
      title: false,
    });
    expect(title).toBe('one');
  });

  it('🗒️ base ignoreTitle', () => {
    const title = getPageTitle({ ...pageProps, pathname: undefined }, true);
    expect(title).toBe('welcome');
  });

  it('🗒️ base title=Ant', () => {
    const title = getPageTitle({ ...pageProps, title: 'Ant' });
    expect(title).toBe('one - Ant');
  });

  it('🗒️ base menu=undefined', () => {
    const title = getPageTitle({ ...pageProps, menu: undefined, title: 'Ant' });
    expect(title).toBe('one - Ant');
  });

  it('🗒️ title is null ', () => {
    const title = getPageTitle({
      ...pageProps,
      title: undefined,
    });
    expect(title).toBe('one');
  });

  it('🗒️ breadcrumb is null ', () => {
    const title = getPageTitle({
      ...pageProps,
      breadcrumb: {},
    });
    expect(title).toBe('Ant Design Pro');
  });

  it('prefers static route over dynamic sibling in RouteMap, plain Map, and breadcrumb object', () => {
    const detail = { path: '/msg-trans/:modelCode', name: 'Detail' };
    const list = { path: '/msg-trans/list', name: 'List' };
    const external = { path: 'https://example.com', name: 'External' };
    const upperExternal = {
      path: 'HTTPS://example.com',
      name: 'UpperExternal',
    };

    for (const entries of [
      [detail, list, external, upperExternal],
      [list, detail, external, upperExternal],
    ]) {
      const { breadcrumb: routeMap } = transformRoute(entries, false);
      expect(
        getPageTitle({
          pathname: '/msg-trans/list',
          breadcrumbMap: routeMap,
          title: 'Pro',
        }),
      ).toBe('List - Pro');
      expect(
        getPageTitle({
          pathname: '/MSG-TRANS/LIST',
          breadcrumbMap: routeMap,
          title: 'Pro',
        }),
      ).toBe('List - Pro');
      expect(
        getPageTitle({
          pathname: '/msg-trans/abc',
          breadcrumbMap: routeMap,
          title: 'Pro',
        }),
      ).toBe('Detail - Pro');
      expect(
        getPageTitle({
          pathname: 'https://example.com',
          breadcrumbMap: routeMap,
          title: 'Pro',
        }),
      ).toBe('Pro');
      expect(
        getPageTitle({
          pathname: 'HTTPS://example.com',
          breadcrumbMap: routeMap,
          title: 'Pro',
        }),
      ).toBe('Pro');

      const plainMap = new Map(entries.map((item) => [item.path, item]));
      expect(
        getPageTitle({
          pathname: '/msg-trans/list',
          breadcrumbMap: plainMap,
          title: 'Pro',
        }),
      ).toBe('List - Pro');
      expect(
        getPageTitle({
          pathname: '/MSG-TRANS/LIST',
          breadcrumbMap: plainMap,
          title: 'Pro',
        }),
      ).toBe('List - Pro');
      expect(
        getPageTitle({
          pathname: '/msg-trans/abc',
          breadcrumbMap: plainMap,
          title: 'Pro',
        }),
      ).toBe('Detail - Pro');
      expect(
        getPageTitle({
          pathname: 'HTTPS://example.com',
          breadcrumbMap: plainMap,
          title: 'Pro',
        }),
      ).toBe('Pro');

      const plainBreadcrumb = Object.fromEntries(
        entries.map((item) => [item.path, item]),
      );
      expect(
        getPageTitle({
          pathname: '/msg-trans/list',
          breadcrumb: plainBreadcrumb,
          title: 'Pro',
        }),
      ).toBe('List - Pro');
      expect(
        getPageTitle({
          pathname: '/MSG-TRANS/LIST',
          breadcrumb: plainBreadcrumb,
          title: 'Pro',
        }),
      ).toBe('List - Pro');
      expect(
        getPageTitle({
          pathname: '/msg-trans/abc',
          breadcrumb: plainBreadcrumb,
          title: 'Pro',
        }),
      ).toBe('Detail - Pro');
      expect(
        getPageTitle({
          pathname: 'HTTPS://example.com',
          breadcrumb: plainBreadcrumb,
          title: 'Pro',
        }),
      ).toBe('Pro');
    }

    // Pure static exact match beats optional-prefix routes when the optional prefix is omitted
    const staticAbar = { path: '/abar', name: 'Static' };
    const optAbar = { path: '/a{/foo}bar', name: 'Optional' };
    for (const entries of [
      [optAbar, staticAbar],
      [staticAbar, optAbar],
    ]) {
      const { breadcrumb: routeMap } = transformRoute(entries, false);
      for (const pathname of ['/ABAR', '/abar/']) {
        expect(
          getPageTitle({ pathname, breadcrumbMap: routeMap, title: 'Pro' }),
        ).toBe('Static - Pro');
      }
      expect(
        getPageTitle({
          pathname: '/a/foobar',
          breadcrumbMap: routeMap,
          title: 'Pro',
        }),
      ).toBe('Optional - Pro');
    }
  });
});
