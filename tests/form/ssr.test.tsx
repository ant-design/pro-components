// @vitest-environment node
import {
  CompactFilter,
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

  const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const html = renderToString(
      <CompactFilter initialValues={{ city: { label: '杭州', value: 'hz' } }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="city"
          label="城市"
          options={[{ label: '杭州', value: 'hz' }]}
          fieldProps={{ labelInValue: true }}
        />
        <CompactFilter.searchSelect
          name="tags"
          label="标签"
          options={[{ label: '急单', value: 'urgent' }]}
        />
      </CompactFilter>,
    );
    expect(html).toContain('城市');
    expect(html).toContain('杭州');
    const layoutEffectWarnings = errorSpy.mock.calls.filter((args) =>
      String(args[0] ?? '').includes('useLayoutEffect'),
    );
    expect(layoutEffectWarnings).toEqual([]);
  } finally {
    errorSpy.mockRestore();
  }
});
