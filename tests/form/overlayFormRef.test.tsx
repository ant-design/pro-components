import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { expect, it, vi } from 'vitest';
import {
  DrawerForm,
  ModalForm,
  ProFormText,
  type ProFormInstance,
} from '../../src';

it.each([ModalForm, DrawerForm])(
  'publishes a usable form to a callback ref after opening a lazy overlay',
  async (Overlay) => {
    const onRef = vi.fn((_form: ProFormInstance | null) => {});
    const demo = (open: boolean) => (
      <Overlay open={open} formRef={onRef} initialValues={{ title: 'ready' }}>
        <ProFormText name="title" />
      </Overlay>
    );
    const view = render(demo(false));
    expect(onRef).not.toHaveBeenCalled();
    view.rerender(demo(true));
    await waitFor(() =>
      expect(onRef.mock.calls.at(-1)?.[0]?.getFieldValue('title')).toBe(
        'ready',
      ),
    );
    view.unmount();
    expect(onRef).toHaveBeenLastCalledWith(null);
  },
);
