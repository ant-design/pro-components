import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { expect, it, vi } from 'vitest';
import { WrapContent } from '../../src/layout/WrapContent';
import {
  createMenuMatcher,
  matchesRoute,
} from '../../src/layout/utils/routeUtils';
import { SettingDrawer } from '../../src/layout/components/SettingDrawer';

it('uses supplied boundary components including object wrappers', async () => {
  const Boundary = ({ children }: React.PropsWithChildren) => (
    <section aria-label="custom">{children}</section>
  );
  const wrappers = [
    React.memo(Boundary),
    React.forwardRef<HTMLElement, React.PropsWithChildren>((props, ref) => (
      <section aria-label="custom" ref={ref}>
        {props.children}
      </section>
    )),
    React.lazy(async () => ({ default: Boundary })),
  ];
  for (const Wrapper of wrappers) {
    const view = render(
      <React.Suspense fallback={null}>
        <WrapContent hasHeader ErrorBoundary={Wrapper}>
          inside
        </WrapContent>
      </React.Suspense>,
    );
    expect((await view.findByLabelText('custom')).textContent).toBe('inside');
    view.unmount();
  }
});

it('preserves literal route case semantics for non-ASCII paths', () => {
  expect(matchesRoute('/k', '/K')).toBe(true);
  expect(matchesRoute('/k', '/K')).toBe(false);
  const matchMenu = createMenuMatcher([{ key: 'k', path: '/k', name: 'K' }]);
  expect(matchMenu('/K')).toEqual([]);
  expect(matchMenu('/K/详情').map((item) => item.key)).toEqual(['k']);
  expect(matchesRoute('/k', '/K/详情', false)).toBe(true);
});

it('reads layout settings from the URL and writes the changed layout back', async () => {
  vi.stubEnv('NODE_ENV', 'TEST');
  const original = window.location.href;
  const onSettingChange = vi.fn();
  window.history.replaceState(
    {},
    '',
    '?layout=side&colorPrimary=daybreak&other=kept',
  );
  try {
    const view = render(
      <SettingDrawer
        collapse
        disableUrlParams={false}
        defaultSettings={{ layout: 'side', headerRender: false }}
        onSettingChange={onSettingChange}
      />,
    );
    const top = await waitFor(() => {
      const option = view.baseElement.querySelector(
        '[class*="block-checkbox-item-top"]',
      );
      if (!option) throw new Error('layout choices are hidden');
      return option;
    });
    fireEvent.click(top);
    await waitFor(() =>
      expect(onSettingChange).toHaveBeenCalledWith(
        expect.objectContaining({ layout: 'top', contentWidth: 'Fixed' }),
      ),
    );
    await waitFor(() =>
      expect(new URLSearchParams(location.search).get('layout')).toBe('top'),
    );
    expect(new URLSearchParams(location.search).get('other')).toBe('kept');
  } finally {
    vi.unstubAllEnvs();
    window.history.replaceState({}, '', original);
  }
});

it('keeps the URL untouched when disableUrlParams is omitted', async () => {
  // 默认不同步 URL（文档默认值 true），读写两个方向都不同步：
  // 初始布局不取自 URL 里的 layout=top，改了设置后查询串也原样保留
  vi.stubEnv('NODE_ENV', 'TEST');
  const original = window.location.href;
  const onSettingChange = vi.fn();
  window.history.replaceState({}, '', '?layout=top&other=kept');
  try {
    const view = render(
      <SettingDrawer
        collapse
        defaultSettings={{ layout: 'side', headerRender: false }}
        onSettingChange={onSettingChange}
      />,
    );
    const tickDisplay = (key: string) =>
      (
        view.baseElement.querySelector(
          `[class*="block-checkbox-item-${key}"] [class*="block-checkbox-selectIcon"]`,
        ) as HTMLElement | null
      )?.style.display;
    await waitFor(() => expect(tickDisplay('side')).toBe('block'));
    expect(tickDisplay('top')).toBe('none');
    fireEvent.click(
      view.baseElement.querySelector('[class*="block-checkbox-item-top"]')!,
    );
    await waitFor(() =>
      expect(onSettingChange).toHaveBeenCalledWith(
        expect.objectContaining({ layout: 'top' }),
      ),
    );
    expect(new URLSearchParams(location.search).toString()).toBe(
      'layout=top&other=kept',
    );
  } finally {
    vi.unstubAllEnvs();
    window.history.replaceState({}, '', original);
  }
});
