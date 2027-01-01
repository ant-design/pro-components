import {
  ProForm,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormText,
} from '@ant-design/pro-components';
import type { ProFormInstance } from '../../src/form';
import { TYPE, createProFormField } from '../../src/form/components/FormItem/createProFormField';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

describe('createProFormField shell', () => {
  it('exposes TYPE marker and builds forwardRef field components', () => {
    const Inner = () => null;
    const Wrapped = createProFormField(Inner);
    expect((Wrapped as { displayName?: string }).displayName).toBe(
      'ProFormComponent',
    );
    expect(TYPE).toBeTypeOf('symbol');
  });

  it('supports dependencies on createProFormField-based ProFormDigit', async () => {
    const { container } = render(
      <ProForm submitter={false} initialValues={{ min: 1 }}>
        <ProFormDigit name="min" fieldProps={{ id: 'digit-min' }} />
        <ProFormDigit name="max" dependencies={['min']} />
      </ProForm>,
    );

    await waitFor(() => {
      expect(container.querySelector('#digit-min')).toBeTruthy();
    });

    fireEvent.change(container.querySelector('#digit-min')!, {
      target: { value: '10' },
    });

    await waitFor(() => {
      expect(
        container.querySelector('input[id$="_max"]'),
      ).toBeTruthy();
    });
  });

  it('loads dependency branch and refreshes request when dependency value changes', async () => {
    const requestFn = vi.fn(async ({ title }: { title?: string }) => [
      { label: title ?? '', value: 'v' },
    ]);

    const { container } = render(
      <ProForm submitter={false} initialValues={{ title: 'alpha' }}>
        <ProFormText name="title" fieldProps={{ id: 'shell-title' }} />
        <ProFormSelect
          name="state"
          label="State"
          dependencies={['title']}
          request={requestFn}
        />
      </ProForm>,
    );

    await waitFor(() => {
      expect(requestFn).toHaveBeenCalled();
    });
    expect(requestFn.mock.calls.some((call) => call[0]?.title === 'alpha')).toBe(
      true,
    );

    fireEvent.change(container.querySelector('#shell-title')!, {
      target: { value: 'beta' },
    });

    await waitFor(() => {
      expect(
        requestFn.mock.calls.some((call) => call[0]?.title === 'beta'),
      ).toBe(true);
    });
  });

  it('lazy-loads standalone light popover shell outside LightFilter', async () => {
    const { container } = render(
      <ProForm submitter={false}>
        <ProFormSwitch
          name="flag"
          label="Flag"
          proFieldProps={{ light: true }}
        />
      </ProForm>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-core-field-label'),
      ).toBeTruthy();
    });
  });

  it('keeps a value written before the standalone light popover shell loads under preserve={false}', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const { container } = render(
      <ProForm formRef={formRef} preserve={false} submitter={false}>
        <ProFormDigit
          name="amount"
          label="Amount"
          proFieldProps={{ light: true }}
        />
      </ProForm>,
    );
    act(() => {
      formRef.current?.setFieldsValue({ amount: 42 });
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(42);

    await waitFor(() => {
      expect(container.querySelector('.ant-pro-core-field-label')).toBeTruthy();
    });
    // 弹层分片换装时卸载过渡期的字段实例，不能把 preserve={false} 的值重置掉
    expect(formRef.current?.getFieldValue('amount')).toBe(42);
  });
});
