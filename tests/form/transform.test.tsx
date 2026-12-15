import { ProForm, ProFormText } from '@ant-design/pro-components';
import { act, render } from '@testing-library/react';
import { ProFormSelect } from '@ant-design/pro-components';
import { describe, expect, it, vi } from 'vitest';
import { waitForWaitTime } from '../util';

describe('ProForm transform (docs + regression tests)', () => {
  it('supports the "simple" pattern: transform={(v) => fn(v)} (return primitive)', async () => {
    const fn = vi.fn();
    const formRef: {
      current: import('@ant-design/pro-components').ProFormInstance | undefined;
    } = { current: undefined };

    render(
      <ProForm
        formRef={formRef}
        onFinish={async (values) => {
          fn(values);
        }}
      >
        <ProFormText name="name" transform={(value) => `${value}:suffix`} />
      </ProForm>,
    );

    await act(async () => {
      formRef.current?.setFieldsValue?.({ name: 'foo' });
      formRef.current?.submit?.();
    });

    await waitForWaitTime(100);
    expect(fn).toHaveBeenCalledWith({ name: 'foo:suffix' });
  });

  it('regression: namePath should be a string[] (nested name)', async () => {
    const fn = vi.fn();
    const formRef: {
      current: import('@ant-design/pro-components').ProFormInstance | undefined;
    } = { current: undefined };

    render(
      <ProForm
        formRef={formRef}
        initialValues={{ company: { name: 'Acme' } }}
        onFinish={async (values) => {
          fn(values);
        }}
      >
        <ProFormText
          name={['company', 'name']}
          transform={(value, namePath) => {
            // If namePath is not string[], we surface it in output for debugging.
            if (!Array.isArray(namePath)) {
              return {
                __transform_namePath_type: typeof namePath,
                __transform_namePath_value: String(namePath),
                __transform_value: value,
              };
            }
            // If namePath is correct, write back to same nested path
            return { company: { name: `${value}:x` } };
          }}
        />
      </ProForm>,
    );

    await act(async () => {
      formRef.current?.submit?.();
    });
    await waitForWaitTime(100);

    // namePath must be string[] so nested transforms merge into the same path.
    expect(fn).toHaveBeenCalledWith({
      company: { name: 'Acme:x' },
    });
  });

  it('keeps a primitive transform at its nested name path (#5803)', async () => {
    const fn = vi.fn();
    const formRef: {
      current: import('@ant-design/pro-components').ProFormInstance | undefined;
    } = { current: undefined };

    render(
      <ProForm formRef={formRef} onFinish={async (values) => fn(values)}>
        <ProFormText
          name={['a', 'b', 'c']}
          initialValue="xxxx"
          transform={() => 'yyyy'}
        />
      </ProForm>,
    );

    await act(async () => {
      formRef.current?.submit?.();
    });
    await waitForWaitTime(100);

    expect(fn).toHaveBeenCalledWith({ a: { b: { c: 'yyyy' } } });
  });

  it('expectation: transform should run on every submit even with initialValue (regression)', async () => {
    const calls: unknown[] = [];
    const formRef: {
      current: import('@ant-design/pro-components').ProFormInstance | undefined;
    } = { current: undefined };

    render(
      <ProForm
        formRef={formRef}
        onFinish={async (values) => {
          calls.push(values);
        }}
      >
        <ProFormText
          name="name111"
          initialValue="foo"
          transform={(value) => `${value}:1111`}
        />
      </ProForm>,
    );

    await act(async () => {
      formRef.current?.submit?.();
    });
    await waitForWaitTime(100);

    await act(async () => {
      formRef.current?.submit?.();
    });
    await waitForWaitTime(100);

    // Expected: each submit sees transformed value (if it only applies once, this will catch it)
    expect(calls.length).toBe(2);
    expect(calls[0]).toEqual({ name111: 'foo:1111' });
    expect(calls[1]).toEqual({ name111: 'foo:1111' });
  });
  it('converts initial values before transforming on submit (#8452)', async () => {
    const onFinish = vi.fn();
    const transform = vi.fn((value: string[]) => value.join('|'));
    const formRef: {
      current: import('@ant-design/pro-components').ProFormInstance | undefined;
    } = { current: undefined };

    render(
      <ProForm
        formRef={formRef}
        initialValues={{ genes: 'FOXP2|GNB4' }}
        onFinish={async (values) => onFinish(values)}
      >
        <ProFormSelect
          name="genes"
          mode="multiple"
          convertValue={(value: string) => value.split('|')}
          transform={transform}
        />
      </ProForm>,
    );

    expect(transform).not.toHaveBeenCalled();
    await act(async () => {
      formRef.current?.submit?.();
    });
    await waitForWaitTime(100);

    expect(transform).toHaveBeenCalledWith(
      ['FOXP2', 'GNB4'],
      ['genes'],
      expect.any(Object),
    );
    expect(onFinish).toHaveBeenCalledWith({ genes: 'FOXP2|GNB4' });
  });
});
