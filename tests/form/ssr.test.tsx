// @vitest-environment node
import {
  DrawerForm,
  LoginForm,
  ModalForm,
  ProForm,
  ProFormGroup,
} from '@ant-design/pro-components';
import { renderToString } from 'react-dom/server';
import { expect, test, vi } from 'vitest';

// Mock window object for SSR environment
if (typeof window === 'undefined') {
  Object.assign(globalThis, {
    window: {
      matchMedia: () => ({
        matches: false,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      }),
      innerWidth: 1024,
      innerHeight: 768,
      document: {
        body: {
          offsetWidth: 1024,
          offsetHeight: 768,
          offsetLeft: 0,
        },
      },
    },
  });
}

test('ssr', () => {
  expect(renderToString(<ProForm />)).toBeDefined();
  expect(renderToString(<ModalForm />)).toBeDefined();
  expect(renderToString(<DrawerForm />)).toBeDefined();
  expect(renderToString(<LoginForm />)).toBeDefined();
  expect(renderToString(<ProFormGroup />)).toBeDefined();
  expect(ProFormGroup).toBe(ProForm.Group);
});

test('CompactFilter renders in real SSR without useLayoutEffect warning', async () => {
  const prevWindow = globalThis.window;
  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const getLayoutEffectWarnings = () =>
    errorSpy.mock.calls.filter((args) =>
      String(args[0] ?? '').includes('useLayoutEffect'),
    );

  try {
    Reflect.deleteProperty(globalThis, 'window');
    vi.resetModules();
    vi.doUnmock('react');

    const realReact = await import('react');
    const { renderToString: realRenderToString } =
      await import('react-dom/server');
    const { preloadAllProFieldValueTypes } =
      await import('../../src/field/FieldLoaders');
    await preloadAllProFieldValueTypes();
    const { CompactFilter } =
      await import('../../src/form/layouts/CompactFilter');

    const html = realRenderToString(
      realReact.createElement(
        CompactFilter,
        { initialValues: { city: { label: '杭州', value: 'hz' } } },
        realReact.createElement(CompactFilter.input, {
          name: 'name',
          label: '名称',
        }),
        realReact.createElement(CompactFilter.select, {
          name: 'city',
          label: '城市',
          options: [{ label: '杭州', value: 'hz' }],
          fieldProps: { labelInValue: true },
        }),
        realReact.createElement(CompactFilter.searchSelect, {
          name: 'tags',
          label: '标签',
          options: [{ label: '急单', value: 'urgent' }],
        }),
      ),
    );
    expect(html).toContain('城市');
    expect(html).toContain('杭州');
    expect(getLayoutEffectWarnings()).toEqual([]);

    // Control probe: verify unmocked React.useLayoutEffect genuinely triggers
    // the SSR warning in this exact test environment.
    const RawLayoutEffectProbe = () => {
      realReact.useLayoutEffect(() => {}, []);
      return realReact.createElement('div', null, 'probe');
    };
    realRenderToString(realReact.createElement(RawLayoutEffectProbe));
    expect(getLayoutEffectWarnings().length).toBeGreaterThan(0);
  } finally {
    errorSpy.mockRestore();
    if (prevWindow !== undefined) {
      Object.assign(globalThis, { window: prevWindow });
    }
    vi.resetModules();
  }
});
