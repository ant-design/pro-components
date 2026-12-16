import {
  ProForm,
  ProFormDependency,
  ProFormText,
} from '@ant-design/pro-components';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

describe('ProFormDependency deep paths (#9119)', () => {
  it('keeps sibling dependencies in the same list item', () => {
    const fn = vi.fn();
    const users = [{ first: 'A', last: 'B' }];
    render(
      <ProForm initialValues={{ users }} submitter={false}>
        <ProFormText name={['users', 0, 'first']} />
        <ProFormText name={['users', 0, 'last']} />
        <ProFormDependency name={[['users', 0, 'first'], ['users', 0, 'last']]}>
          {(values) => {
            fn(values);
            return null;
          }}
        </ProFormDependency>
      </ProForm>,
    );
    expect(fn).toHaveBeenLastCalledWith({ users });
  });

  it('keeps earlier list items when a transform fills sparse slots with undefined', () => {
    const fn = vi.fn();
    const { getByLabelText } = render(
      <ProForm initialValues={{ users: [{ first: 'A' }] }} submitter={false}>
        <ProFormText name="other" transform={(value) => value} />
        <ProFormText name={['users', 0, 'first']} />
        <ProFormText name={['users', 1, 'last']} label="Last" />
        <ProFormDependency name={[['users', 0, 'first'], ['users', 1, 'last']]}>
          {(values) => {
            fn(values);
            return null;
          }}
        </ProFormDependency>
      </ProForm>,
    );
    fireEvent.change(getByLabelText('Last'), { target: { value: 'B' } });
    expect(fn).toHaveBeenLastCalledWith({
      users: [{ first: 'A' }, { last: 'B' }],
    });
  });

  it('keeps a shared key when a later transform returns undefined for it', () => {
    const fn = vi.fn();
    const { getByLabelText } = render(
      <ProForm initialValues={{ first: 'A' }} submitter={false}>
        <ProFormText name="first" transform={() => ({ shared: 'kept' })} />
        <ProFormText
          name="second"
          label="Second"
          transform={() => ({ shared: undefined })}
        />
        <ProFormDependency name={['first', 'second']}>
          {(values) => {
            fn(values);
            return null;
          }}
        </ProFormDependency>
      </ProForm>,
    );
    fireEvent.change(getByLabelText('Second'), { target: { value: 'B' } });
    expect(fn).toHaveBeenLastCalledWith({ shared: 'kept' });
  });

  it('multiple deps sharing namePath[1] output all values (initial)', async () => {
    const fn = vi.fn();
    render(
      <ProForm
        initialValues={{ a: { b: { c: 'c-value', d: 'd-value' } } }}
        submitter={false}
      >
        <ProFormText name={['a', 'b', 'c']} label="c" />
        <ProFormText name={['a', 'b', 'd']} label="d" />
        <ProFormDependency name={[['a', 'b', 'c'], ['a', 'b', 'd']]}>
          {(values) => {
            fn(values);
            return <div>{JSON.stringify(values)}</div>;
          }}
        </ProFormDependency>
      </ProForm>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 100));
    });
    expect(fn).toHaveBeenLastCalledWith({
      a: { b: { c: 'c-value', d: 'd-value' } },
    });
  });

  it('multiple deps sharing namePath[1] after edit', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm initialValues={{ a: { b: { c: '', d: '' } } }} submitter={false}>
        <ProFormText
          name={['a', 'b', 'c']}
          label="c"
          fieldProps={{ id: 'input-c' }}
        />
        <ProFormText
          name={['a', 'b', 'd']}
          label="d"
          fieldProps={{ id: 'input-d' }}
        />
        <ProFormDependency name={[['a', 'b', 'c'], ['a', 'b', 'd']]}>
          {(values) => {
            fn(values);
            return <div>{JSON.stringify(values)}</div>;
          }}
        </ProFormDependency>
      </ProForm>,
    );
    await act(async () => {
      fireEvent.change(container.querySelector('#input-c')!, {
        target: { value: 'C1' },
      });
    });
    await act(async () => {
      fireEvent.change(container.querySelector('#input-d')!, {
        target: { value: 'D1' },
      });
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 100));
    });
    expect(fn).toHaveBeenLastCalledWith({
      a: { b: { c: 'C1', d: 'D1' } },
    });
  });

  it('deps with different namePath[0] keep independent values', async () => {
    const fn = vi.fn();
    render(
      <ProForm
        initialValues={{ x: { y: { c: 'c-value' } }, z: { y: { d: 'd-value' } } }}
        submitter={false}
      >
        <ProFormDependency name={[['x', 'y', 'c'], ['z', 'y', 'd']]}>
          {(values) => {
            fn(values);
            return <div>{JSON.stringify(values)}</div>;
          }}
        </ProFormDependency>
      </ProForm>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 100));
    });
    expect(fn).toHaveBeenLastCalledWith({
      x: { y: { c: 'c-value' } },
      z: { y: { d: 'd-value' } },
    });
  });
});
