import { ProLayout, type MenuDataItem } from '@ant-design/pro-components';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, expectTypeOf, it } from 'vitest';
import {
  createMenuMatcher,
  transformRoute,
} from '../../src/layout/utils/routeUtils';

const routes = Array.from({ length: 1000 }, (_, i) => ({
  name: 'Item ' + i,
  path: '/item/' + i,
}));
afterEach(cleanup);

describe('large menu', () => {
  it('navigates all 1000 routes and preserves dynamic matches and segment boundaries', () => {
    const { menuData } = transformRoute(
      [...routes, { path: '/item/:id', name: 'Detail' }],
      false,
    );
    const lookup = createMenuMatcher(menuData);
    for (const [i, route] of routes.entries()) {
      expect(lookup(route.path, true)).toEqual([menuData[i]]);
    }
    expect(lookup('/item/other', true)).toEqual([menuData[1000]]);
    expect(lookup('/item/other', true, true)).toEqual([menuData[1000]]);
    expect(lookup('/ITEM/999/', true, true)[0]).toBe(menuData[999]);
    expect(lookup('/item/999/details', true, true)).toEqual([]);
    expect(lookup('/item/999/details', true)[0]).toBe(menuData[999]);
  });
  it('renders and changes selection on a flat 1000-item sidebar', async () => {
    type Menu = MenuDataItem<{ permission: string }>;
    expectTypeOf<
      NonNullable<Menu['children']>[number]['permission']
    >().toEqualTypeOf<string>();
    const route = { routes };
    const layout = (pathname: string) => (
      <ProLayout
        layout="side"
        disableMobile
        route={route}
        location={{ pathname }}
        menu={{ locale: false }}
        collapsed={false}
      />
    );
    const { container, rerender } = render(layout('/item/0'));
    const selected = () =>
      container.querySelector('.ant-menu-item-selected')?.textContent;
    await waitFor(() => expect(selected()).toBe('Item 0'));
    expect(
      container.querySelectorAll('.ant-menu-item').length,
    ).toBeGreaterThanOrEqual(1000);
    rerender(layout('/item/999'));
    await waitFor(() => expect(selected()).toBe('Item 999'));
  });
});
