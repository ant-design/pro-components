import {
  CompactFilter,
  LightFilter,
  ProForm,
  ProFormFieldSet,
  ProFormText,
} from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { Input } from 'antd';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProFormInstance } from '../../src/form';

afterEach(() => {
  cleanup();
});

describe('ProFormFieldSet', () => {
  it('😊 ProFormFieldSet should render', async () => {
    const { container } = render(
      <ProForm>
        <ProFormFieldSet name="list">
          <ProFormText
            fieldProps={{
              id: 'filedSet1',
            }}
            key="filedSet1"
          />
          <ProFormText
            fieldProps={{
              id: 'filedSet2',
            }}
            key="filedSet2"
          />
        </ProFormFieldSet>
      </ProForm>,
    );

    // Wait for the form to render
    await waitFor(() => {
      expect(container.querySelector('#filedSet1')).toBeTruthy();
      expect(container.querySelector('#filedSet2')).toBeTruthy();
    });

    // Check that the submit button exists
    const submitButton = await screen.findByText('提 交');
    expect(submitButton).toBeTruthy();
  });

  it('😊 ProFormFieldSet input changes', async () => {
    const { container } = render(
      <ProForm>
        <ProFormFieldSet name="list">
          <ProFormText
            fieldProps={{
              id: 'filedSet1',
            }}
            key="filedSet1"
          />
          <ProFormText
            fieldProps={{
              id: 'filedSet2',
            }}
            key="filedSet2"
          />
        </ProFormFieldSet>
      </ProForm>,
    );

    // Wait for the form to render
    await waitFor(() => {
      expect(container.querySelector('#filedSet1')).toBeTruthy();
      expect(container.querySelector('#filedSet2')).toBeTruthy();
    });

    // Test input change
    fireEvent.change(container.querySelector('#filedSet1')!, {
      target: {
        value: '111',
      },
    });

    expect(container.querySelector('#filedSet1')).toHaveValue('111');

    fireEvent.change(container.querySelector('#filedSet2')!, {
      target: {
        value: '222',
      },
    });

    expect(container.querySelector('#filedSet2')).toHaveValue('222');
  });

  it('😊 ProFormFieldSet with Input component', async () => {
    const { container } = render(
      <ProForm>
        <ProFormFieldSet name="list">
          <Input id="filedSet1" key="filedSet1" />
          <ProFormText
            fieldProps={{
              id: 'filedSet2',
            }}
            key="filedSet2"
          />
        </ProFormFieldSet>
      </ProForm>,
    );

    // Wait for the form to render
    await waitFor(() => {
      expect(container.querySelector('#filedSet1')).toBeTruthy();
      expect(container.querySelector('#filedSet2')).toBeTruthy();
    });

    // Test input change
    fireEvent.change(container.querySelector('#filedSet1')!, {
      target: {
        value: '111',
      },
    });

    expect(container.querySelector('#filedSet1')).toHaveValue('111');

    fireEvent.change(container.querySelector('#filedSet2')!, {
      target: {
        value: '222',
      },
    });

    expect(container.querySelector('#filedSet2')).toHaveValue('222');
  });

  it('😊 ProFormFieldSet transform', async () => {
    const { container } = render(
      <ProForm>
        <ProFormFieldSet
          name="list"
          transform={(value: string[]) => {
            return {
              list: [...value],
              listKey: value[0],
            };
          }}
        >
          <ProFormText
            fieldProps={{
              id: 'filedSet1',
            }}
            key="filedSet1"
          />
          <ProFormText
            fieldProps={{
              id: 'filedSet2',
            }}
            key="filedSet2"
          />
        </ProFormFieldSet>
      </ProForm>,
    );

    // Wait for the form to render
    await waitFor(() => {
      expect(container.querySelector('#filedSet1')).toBeTruthy();
      expect(container.querySelector('#filedSet2')).toBeTruthy();
    });

    fireEvent.change(container.querySelector('#filedSet1')!, {
      target: {
        value: '111',
      },
    });

    fireEvent.change(container.querySelector('#filedSet2')!, {
      target: {
        value: '222',
      },
    });

    expect(container.querySelector('#filedSet1')).toHaveValue('111');
    expect(container.querySelector('#filedSet2')).toHaveValue('222');
  });

  it('😊 ProFormFieldSet convertValue', async () => {
    const { container } = render(
      <ProForm initialValues={{ list: '1,2', listKey: '2' }}>
        <ProFormFieldSet
          name="list"
          convertValue={(value: string) => {
            return value.split(',').map((item) => Number(item));
          }}
        >
          <ProFormText
            fieldProps={{
              id: 'filedSet1',
            }}
            key="filedSet1"
          />
          <ProFormText
            fieldProps={{
              id: 'filedSet2',
            }}
            key="filedSet2"
          />
        </ProFormFieldSet>

        <ProFormText
          fieldProps={{
            id: 'filedSet3',
          }}
          convertValue={(value: string) => {
            return value + '-2';
          }}
          name="listKey"
          key="filedSet3"
        />
      </ProForm>,
    );

    // Wait for the form to render
    await waitFor(() => {
      expect(container.querySelector('#filedSet1')).toBeTruthy();
      expect(container.querySelector('#filedSet2')).toBeTruthy();
      expect(container.querySelector('#filedSet3')).toBeTruthy();
    });

    expect(container.querySelector('#filedSet1')).toHaveValue('1');
    expect(container.querySelector('#filedSet2')).toHaveValue('2');
    expect(container.querySelector('#filedSet3')).toHaveValue('2-2');
  });

  it('😊 ProFormFieldSet preserves top-level onChange and single fieldProps.onChange on LightFilter and CompactFilter helpers', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const lightTopOnChange = vi.fn();
    const lightFieldOnChange = vi.fn();
    const compactTopOnChange = vi.fn();
    const compactFieldOnChange = vi.fn();

    const { container } = render(
      <ProForm formRef={formRef}>
        <ProFormFieldSet name="pair">
          <LightFilter.input
            proFieldProps={{ light: false }}
            onChange={lightTopOnChange}
            fieldProps={{
              id: 'light-helper-input',
              onChange: lightFieldOnChange,
            }}
          />
          <CompactFilter.input
            onChange={compactTopOnChange}
            fieldProps={{
              id: 'compact-helper-input',
              onChange: compactFieldOnChange,
            }}
          />
        </ProFormFieldSet>
      </ProForm>,
    );

    const lightInput = await waitFor(() => {
      const el = container.querySelector<HTMLInputElement>(
        '#light-helper-input',
      );
      expect(el).toBeTruthy();
      return el!;
    });
    const compactInput = container.querySelector<HTMLInputElement>(
      '#compact-helper-input',
    )!;
    expect(compactInput).toBeTruthy();
    expect(
      container.querySelectorAll('.ant-pro-core-field-label'),
    ).toHaveLength(0);

    fireEvent.change(lightInput, { target: { value: 'foo' } });
    expect(lightTopOnChange).toHaveBeenCalledTimes(1);
    expect(lightFieldOnChange).toHaveBeenCalledTimes(1);
    expect(formRef.current?.getFieldValue('pair')).toEqual(['foo']);

    fireEvent.change(compactInput, { target: { value: 'bar' } });
    expect(compactTopOnChange).toHaveBeenCalledTimes(1);
    expect(compactFieldOnChange).toHaveBeenCalledTimes(1);
    expect(formRef.current?.getFieldValue('pair')).toEqual(['foo', 'bar']);
  });
});
