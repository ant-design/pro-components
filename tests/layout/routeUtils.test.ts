import { describe, expect, it, vi } from 'vitest';
import { getBreadcrumb } from '../../src/layout/utils/getBreadcrumbProps';
import {
  getMatchMenu,
  transformRoute,
} from '../../src/layout/utils/routeUtils';

describe('layout route utilities', () => {
  it('formats relative routes and resolves dynamic breadcrumbs', () => {
    const formatMessage = vi.fn(
      ({ defaultMessage }) => `i18n:${defaultMessage}`,
    );
    const { breadcrumb, menuData } = transformRoute(
      [
        {
          path: '/users',
          name: 'users',
          routes: [{ path: ':id', name: 'detail' }],
        },
      ],
      true,
      formatMessage,
    );

    expect(menuData[0]).toMatchObject({ path: '/users', name: 'i18n:users' });
    expect(menuData[0].children?.[0]).toMatchObject({
      path: '/users/:id',
      name: 'i18n:detail',
    });
    expect(breadcrumb.get('/users/42')?.path).toBe('/users/:id');
    expect(
      getMatchMenu('/users/42', menuData, true).map((item) => item.path),
    ).toEqual(['/users', '/users/:id']);
  });

  it('prefers a static route over a dynamic sibling regardless of menu order', () => {
    const routes = [
      {
        path: '/msg-trans',
        name: 'msg-trans',
        routes: [
          { path: 'list', name: 'list', key: 'msg-trans-list' },
          { path: ':modelCode', name: 'detail', key: 'msg-trans-detail' },
        ],
      },
    ];
    const reversed = [
      { ...routes[0], routes: [...routes[0].routes].reverse() },
    ];
    for (const ordered of [routes, reversed]) {
      const { breadcrumb, menuData } = transformRoute(ordered, false);
      const matched = getMatchMenu('/msg-trans/list', menuData, true);
      expect(matched.map((item) => item.path)).toEqual([
        '/msg-trans',
        '/msg-trans/list',
      ]);
      expect(breadcrumb.get('/msg-trans/list')?.key).toBe('msg-trans-list');
      expect(breadcrumb.get('/MSG-TRANS/LIST')?.key).toBe('msg-trans-list');
      // A non-static segment still resolves to the dynamic route.
      const dynamic = getMatchMenu('/msg-trans/abc', menuData, true);
      expect(dynamic[dynamic.length - 1]).toMatchObject({
        path: '/msg-trans/:modelCode',
        key: 'msg-trans-detail',
      });
    }
  });

  it('ranks literals > params > optional groups > wildcards including inline wildcards and escaped tokens', () => {
    // Inline wildcard /files/pre*rest must rank below parameter /files/:id
    const fileRoutes = [
      {
        path: '/files',
        name: 'files',
        routes: [
          { path: 'pre*rest', name: 'wildcard', key: 'files-wildcard' },
          { path: ':id', name: 'param', key: 'files-param' },
        ],
      },
    ];
    const fileRoutesReversed = [
      { ...fileRoutes[0], routes: [...fileRoutes[0].routes].reverse() },
    ];
    for (const ordered of [fileRoutes, fileRoutesReversed]) {
      const { breadcrumb, menuData } = transformRoute(ordered, false);
      expect(
        getMatchMenu('/files/prefix', menuData, true).map((item) => item.key),
      ).toEqual(['/files', 'files-param']);
      expect(breadcrumb.get('/files/prefix')?.key).toBe('files-param');
    }

    // Escaped literal characters beat params; required optional-literal parts
    // beat params; params beat optional groups and wildcards; unequal-length
    // routes prefer required tail segments over absent over optional segments.
    const tokenRoutes = [
      { path: '/a/*rest', name: 'wild', key: 'a-wild' },
      { path: '/a/{:opt}', name: 'opt', key: 'a-opt' },
      { path: '/a/{bar}', name: 'opt-only-lit', key: 'a-opt-only-lit' },
      { path: '/a/pre{:opt}', name: 'pre-opt', key: 'a-pre-opt' },
      { path: '/a/:id', name: 'param', key: 'a-param' },
      { path: '/a/\\:literal', name: 'escaped-colon', key: 'a-escaped-colon' },
      { path: '/a/\\*literal', name: 'escaped-star', key: 'a-escaped-star' },
      { path: '/a/foo{bar}', name: 'opt-suffix', key: 'a-opt-suffix' },
      { path: '/a/foo{/bar}', name: 'opt-seg', key: 'a-opt-seg' },
      { path: '/a/foo', name: 'exact-foo', key: 'a-exact-foo' },
      { path: '/b/*rest', name: 'b-wild', key: 'b-wild' },
      { path: '/b/*rest/end', name: 'b-wild-end', key: 'b-wild-end' },
      { path: '/d/:id', name: 'd-param', key: 'd-param' },
      { path: '/d/item/', name: 'd-static', key: 'd-static' },
      { path: '/legacy/*', name: 'legacy-wild', key: 'legacy-wild' },
      { path: '/legacy/:id', name: 'legacy-param', key: 'legacy-param' },
    ];
    for (const ordered of [tokenRoutes, [...tokenRoutes].reverse()]) {
      const { breadcrumb, menuData } = transformRoute(ordered, false);

      expect(getMatchMenu('/a/:literal', menuData, true)[0]?.key).toBe(
        'a-escaped-colon',
      );
      expect(getMatchMenu('/a/*literal', menuData, true)[0]?.key).toBe(
        'a-escaped-star',
      );
      expect(getMatchMenu('/a/foobar', menuData, true)[0]?.key).toBe(
        'a-opt-suffix',
      );
      expect(getMatchMenu('/a/bar', menuData, true)[0]?.key).toBe('a-param');
      expect(
        getMatchMenu('/a/pre1', menuData, true).map((item) => item.key),
      ).toEqual(
        ordered === tokenRoutes
          ? ['a-pre-opt', 'a-param']
          : ['a-param', 'a-pre-opt'],
      );
      expect(getMatchMenu('/a/other', menuData, true)[0]?.key).toBe('a-param');
      expect(breadcrumb.get('/A/FOO')?.key).toBe('a-exact-foo');
      expect(breadcrumb.get('/b/x/y/end')?.key).toBe('b-wild-end');
      expect(breadcrumb.get('/D/ITEM/')?.key).toBe('d-static');
      expect(breadcrumb.get('/legacy/123')?.key).toBe('legacy-param');
      expect(
        getMatchMenu('/legacy/123', menuData, true).map((item) => item.key),
      ).toEqual(['legacy-param']);
    }

    // Optional param beats wildcard when no required param matches
    const optVsWild = [
      { path: '/c/*rest', name: 'c-wild', key: 'c-wild' },
      { path: '/c/{:opt}', name: 'c-opt', key: 'c-opt' },
    ];
    for (const ordered of [optVsWild, [...optVsWild].reverse()]) {
      const { breadcrumb, menuData } = transformRoute(ordered, false);
      expect(getMatchMenu('/c/item', menuData, true)[0]?.key).toBe('c-opt');
      expect(breadcrumb.get('/c/item')?.key).toBe('c-opt');
    }

    // Optional group slash followed by required text or param still ranks as required,
    // while pure static exact matches still beat omitted optional-prefix routes.
    const optPrefixRoutes = [
      { path: '/a/:id', name: 'param', key: 'a-param' },
      { path: '/a{/foo}bar', name: 'opt-prefix-lit', key: 'a-opt-prefix-lit' },
      { path: '/abar', name: 'static-abar', key: 'static-abar' },
      { path: '/a{/}baz', name: 'opt-slash-lit', key: 'a-opt-slash-lit' },
      { path: '/abaz', name: 'static-abaz', key: 'static-abaz' },
      {
        path: '/a{/foo}:id',
        name: 'opt-prefix-param',
        key: 'a-opt-prefix-param',
      },
      { path: '/a/*rest', name: 'wild', key: 'a-wild' },
    ];
    for (const ordered of [optPrefixRoutes, [...optPrefixRoutes].reverse()]) {
      const { breadcrumb, menuData } = transformRoute(ordered, false);
      const plainMap = new Map(ordered.map((item) => [item.path, item]));
      expect(
        getMatchMenu('/a/foobar', menuData, true).map((item) => item.key),
      ).toEqual(['a-opt-prefix-lit']);
      expect(breadcrumb.get('/a/foobar')?.key).toBe('a-opt-prefix-lit');
      expect(
        getMatchMenu('/a/baz', menuData, true).map((item) => item.key),
      ).toEqual(['a-opt-slash-lit']);
      expect(breadcrumb.get('/a/baz')?.key).toBe('a-opt-slash-lit');
      for (const path of ['/ABAR', '/abar/']) {
        expect(breadcrumb.get(path)?.key).toBe('static-abar');
        expect(getBreadcrumb(plainMap, path).key).toBe('static-abar');
        expect(
          getMatchMenu(path, menuData, true).map((item) => item.key),
        ).toEqual(['static-abar']);
        expect(
          getMatchMenu(path, menuData, true, true).map((item) => item.key),
        ).toEqual(['static-abar']);
      }
      for (const path of ['/ABAZ', '/abaz/']) {
        expect(breadcrumb.get(path)?.key).toBe('static-abaz');
        expect(getBreadcrumb(plainMap, path).key).toBe('static-abaz');
        expect(
          getMatchMenu(path, menuData, true).map((item) => item.key),
        ).toEqual(['static-abaz']);
        expect(
          getMatchMenu(path, menuData, true, true).map((item) => item.key),
        ).toEqual(['static-abaz']);
      }
      expect(
        getMatchMenu('/a/foo123', menuData, true).map((item) => item.key),
      ).toEqual(
        ordered === optPrefixRoutes
          ? ['a-param', 'a-opt-prefix-param']
          : ['a-opt-prefix-param', 'a-param'],
      );
    }

    // Optional tail segments and trailing slashes must share matched depth
    // with static siblings while preserving true ancestors and dynamic fallback.
    const msgChildren = [
      { path: 'list', name: 'list', key: 'msg-list' },
      { path: ':id{/:tab}', name: 'opt-tab', key: 'msg-opt-tab' },
      { path: ':id/', name: 'trailing-param', key: 'msg-trailing-param' },
    ];
    for (const children of [msgChildren, [...msgChildren].reverse()]) {
      const { menuData } = transformRoute(
        [{ path: '/msg', name: 'msg', key: 'msg', routes: children }],
        false,
      );
      expect(
        getMatchMenu('/msg/list', menuData, true).map((item) => item.key),
      ).toEqual(['msg', 'msg-list']);
      expect(
        getMatchMenu('/msg/list', menuData, true, true).map((item) => item.key),
      ).toEqual(['msg', 'msg-list']);
      expect(
        getMatchMenu('/msg/list/', menuData, true).map((item) => item.key),
      ).toEqual(['msg', 'msg-list']);
      expect(
        getMatchMenu('/msg/list/', menuData, true, true).map(
          (item) => item.key,
        ),
      ).toEqual(['msg', 'msg-list']);
      // Dynamic fallback and deeper optional tab match still resolve properly.
      expect(
        getMatchMenu('/msg/abc', menuData, true).map((item) => item.key),
      ).toEqual(['msg', 'msg-opt-tab']);
      expect(
        getMatchMenu('/msg/list/detail', menuData, true).map(
          (item) => item.key,
        ),
      ).toEqual(['msg', 'msg-list', 'msg-opt-tab']);
    }

    // Segments swallowed by a wildcard must not boost its menu depth above
    // a deeper static prefix (regardless of menu order or trailing slash).
    const catchAllRoutes = [
      { path: '/users/list', name: 'users-list', key: 'users-list' },
      { path: '/*rest', name: 'catch-all', key: 'catch-all' },
    ];
    for (const ordered of [catchAllRoutes, [...catchAllRoutes].reverse()]) {
      const { menuData } = transformRoute(ordered, false);
      const matched = getMatchMenu('/users/list/1', menuData, true);
      expect(matched[matched.length - 1]?.key).toBe('users-list');
      const trailing = getMatchMenu('/users/list/', menuData, true);
      expect(trailing[trailing.length - 1]?.key).toBe('users-list');
    }

    // Optional segment omitted + wildcard swallowing extra segments must not
    // inflate depth past the actual non-wildcard route depth.
    const optWildRoutes = [
      { path: '/x/sub', name: 'x-sub', key: 'x-sub' },
      { path: '/x{/opt}/*rest', name: 'x-opt-wild', key: 'x-opt-wild' },
    ];
    for (const ordered of [optWildRoutes, [...optWildRoutes].reverse()]) {
      const { menuData } = transformRoute(ordered, false);
      expect(
        getMatchMenu('/x/sub/a/b', menuData, true).map((item) => item.key),
      ).toEqual(['x-sub']);
      const matchedOpt = getMatchMenu('/x/opt/a/b', menuData, true);
      expect(matchedOpt[matchedOpt.length - 1]?.key).toBe('x-opt-wild');
    }

    // Legacy /* fallback must also cap depth at pattern depth.
    const legacyDepthRoutes = [
      { path: '/legacy/a/b', name: 'legacy-ab', key: 'legacy-ab' },
      { path: '/legacy/*', name: 'legacy-wild', key: 'legacy-wild' },
    ];
    for (const ordered of [
      legacyDepthRoutes,
      [...legacyDepthRoutes].reverse(),
    ]) {
      const { menuData } = transformRoute(ordered, false);
      const matched = getMatchMenu('/legacy/a/b/c', menuData, true);
      expect(matched[matched.length - 1]?.key).toBe('legacy-ab');
    }
  });

  it('gives pathless sibling layouts stable unique keys', () => {
    const { menuData } = transformRoute(
      [
        { layout: 'mix', name: 'first', routes: [{ path: '/first' }] },
        { layout: 'top', name: 'second', routes: [{ path: '/second' }] },
      ],
      false,
    );

    expect(menuData.map((item) => item.key)).toEqual([
      'route-/-0',
      'route-/-1',
    ]);
  });

  it('flattens flatMenu children and omits hidden menu branches', () => {
    const { breadcrumb, menuData } = transformRoute(
      [
        {
          path: '/group',
          flatMenu: true,
          routes: [{ path: 'visible', name: 'visible' }],
        },
        { path: '/hidden', name: 'hidden', hideInMenu: true },
      ],
      false,
    );

    expect(menuData).toHaveLength(1);
    expect(menuData[0]).toMatchObject({
      path: '/group/visible',
      name: 'visible',
    });
    expect(breadcrumb.get('/hidden')?.name).toBe('hidden');
  });

  it('prefers static and more specific routes in getBreadcrumb with a plain Map', () => {
    const entries: [string, { path: string; name: string }][] = [
      ['https://example.com', { path: 'https://example.com', name: 'Ext' }],
      ['HTTPS://example.com', { path: 'HTTPS://example.com', name: 'Upper' }],
      ['/msg-trans/*', { path: '/msg-trans/*', name: 'Legacy' }],
      ['/msg-trans/*rest', { path: '/msg-trans/*rest', name: 'Wild' }],
      [
        '/msg-trans/:modelCode',
        { path: '/msg-trans/:modelCode', name: 'Detail' },
      ],
      ['/msg-trans/list', { path: '/msg-trans/list', name: 'List' }],
    ];
    for (const ordered of [entries, [...entries].reverse()]) {
      const plainMap = new Map(ordered);
      expect(getBreadcrumb(plainMap, '/MSG-TRANS/LIST').name).toBe('List');
      expect(getBreadcrumb(plainMap, '/msg-trans/abc').name).toBe('Detail');
      expect(getBreadcrumb(plainMap, '/msg-trans/a/b').name).toBe('Wild');
      expect(getBreadcrumb(plainMap, 'HTTPS://example.com')).toEqual({
        path: '',
      });
    }
  });
});
