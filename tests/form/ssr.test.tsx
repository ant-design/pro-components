// @vitest-environment node
import {
  DrawerForm,
  LoginForm,
  ModalForm,
  ProForm,
  ProFormGroup,
} from '@ant-design/pro-components';
import { renderToString } from 'react-dom/server';
import { expect, test } from 'vitest';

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
