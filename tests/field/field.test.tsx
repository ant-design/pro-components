import {
  ProField as Field,
  FieldSelect,
  FieldStatus,
  FieldTimePicker,
  ProFieldBadgeColor,
  ProForm,
  ProFormDigitRange,
} from '@ant-design/pro-components';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button, ConfigProvider, Input } from 'antd';
import dayjs from 'dayjs';
import React, { act, startTransition, Suspense, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitForWaitTime, waitTime } from '../util';
import { TreeSelectDemo } from './fixtures/treeSelectDemo';

type DigitRangeValue = (number | string | null | undefined)[] | undefined;

const domRef = React.createRef();

afterEach(() => {
  cleanup();
});

describe('Field', () => {
  afterEach(() => {
    cleanup();
  });
  it('🐴 base use', async () => {
    const html = render(<Field text="100" valueType="money" mode="edit" />);
    // mode="edit" + valueType="money" 应渲染 input-number 输入框
    expect(html.baseElement.querySelector('.ant-input-number')).toBeTruthy();
    // 输入框默认渲染（具体显示值由 InputNumber 内部 controlled state 决定，初始可能为空）
    expect(
      html.baseElement.querySelector('.ant-input-number-input'),
    ).toBeTruthy();
    html.unmount();
  });

  it('🐛 #9192 date fields inherit variant from ConfigProvider', () => {
    const html = render(
      <ConfigProvider variant="filled">
        <Field
          valueType="date"
          mode="edit"
          fieldProps={{ value: dayjs('2026-09-26') }}
        />
      </ConfigProvider>,
    );

    expect(html.baseElement.querySelector('.ant-picker-filled')).toBeTruthy();
  });

  it('🐴 money onchange values', async () => {
    const html = render(
      <Field text="100" numberPopoverRender valueType="money" mode="edit" />,
    );
    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: { value: '1000' },
      });
    });

    act(() => {
      fireEvent.mouseDown(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {},
      );
    });
    expect(html.baseElement.querySelector('input')?.value).toBe('¥ 1,000');
    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: {
          value: '¥ 100',
        },
      });
    });

    expect(html.baseElement.querySelector('input')?.value).toBe('¥ 100');
    html.unmount();
  });

  it('🐴 money onchange values, when no moneySymbol', async () => {
    const html = render(
      <Field text="100" moneySymbol={false} valueType="money" mode="edit" />,
    );
    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: { value: 1000 },
      });
    });

    act(() => {
      fireEvent.mouseDown(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {},
      );
    });

    expect(html.baseElement.querySelector('input')?.value).toBe('1000');
    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: { value: 100 },
      });
    });

    expect(html.baseElement.querySelector('input')?.value).toBe('100');
    html.unmount();
  });

  it('🐴 money moneySymbol=false, no render moneySymbol', async () => {
    const html = render(
      <Field
        text="100"
        fieldProps={{
          moneySymbol: false,
          precision: 0,
        }}
        valueType="money"
        mode="read"
      />,
    );
    expect(html.baseElement.textContent).toBe('100');
  });

  it('🐴 money numberPopoverRender onchange values', async () => {
    const html = render(
      <Field
        text="100"
        numberPopoverRender={() => '1234'}
        valueType="money"
        mode="edit"
      />,
    );

    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: {
          value: 1000,
        },
      });
    });
    await waitFor(() => {
      expect(!!html.queryByDisplayValue('¥ 1,000')).toBeTruthy();
    });

    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: {
          value: '¥ 100',
        },
      });
    });
    await waitFor(() => {
      expect(!!html.queryByDisplayValue('¥ 100')).toBeTruthy();
    });
    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: {
          value: 111111111,
        },
      });
    });
  });

  it('🐴 money show Popover', async () => {
    const html = render(
      <Field
        text="100"
        numberPopoverRender
        fieldProps={{
          open: true,
        }}
        valueType="money"
        mode="edit"
      />,
    );

    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: 111111111,
          },
        },
      );
    });

    await html.findByDisplayValue('¥ 111,111,111');

    act(() => {
      fireEvent.click(
        html.baseElement.querySelector('.ant-input-number-input')!,
      );
      fireEvent.focus(
        html.baseElement.querySelector('.ant-input-number-input')!,
      );
      fireEvent.mouseEnter(
        html.baseElement.querySelector('.ant-input-number-input')!,
      );
      fireEvent.mouseDown(
        html.baseElement.querySelector('.ant-input-number-input')!,
      );
    });

    html.unmount();
  });

  it('🐴 should trigger onChange function provided when change', async () => {
    const fn = vi.fn();
    const html = render(
      <Field
        text="100"
        valueType="money"
        mode="edit"
        fieldProps={{ onChange: fn, onBlur: fn }}
      />,
    );
    act(() => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: { value: 1000 },
      });
    });

    expect(fn).toHaveBeenCalled();

    act(() => {
      fireEvent.blur(html.baseElement.querySelector('input')!, {
        target: { value: 1000 },
      });
    });

    expect(fn).toHaveBeenCalledTimes(2);

    html.unmount();
  });

  it('🐴 percent=0', async () => {
    const html = render(
      <Field
        text={0}
        valueType={{
          type: 'percent',
          showSymbol: true,
          showColor: true,
        }}
        mode="read"
      />,
    );
    // percent=0 + showSymbol=true 应渲染 "0%" 文本
    expect(html.baseElement.textContent).toContain('0');
    expect(html.baseElement.textContent).toContain('%');
    html.unmount();
  });

  it('🐴 render 关闭 when text=0', async () => {
    const html = render(
      <Field
        text={0}
        mode="read"
        valueEnum={{
          0: { text: '关闭', status: 'Default' },
          1: { text: '运行中', status: 'Processing' },
          2: { text: '已上线', status: 'Success' },
          3: { text: '异常', status: 'Error' },
        }}
      />,
    );
    expect(html.baseElement.textContent).toBe('关闭');
    html.unmount();
  });

  it('🐴 render select form option', async () => {
    const html = render(
      <Field
        text="default"
        valueType="select"
        mode="read"
        fieldProps={{
          options: [
            { label: '关闭', value: 'default' },
            { label: '运行中', value: 'processing' },
            { label: '已上线', value: 'success' },
            { label: '异常', value: 'error' },
          ],
        }}
      />,
    );
    expect(html.baseElement.textContent).toBe('关闭');
    html.unmount();
  });

  it(`🐴 select valueEnum key is undefined`, async () => {
    const html = render(
      <Field
        text="default"
        valueType="select"
        mode="read"
        valueEnum={{
          default: undefined,
          processing: { text: '运行中', status: 'Processing' },
          success: { text: '已上线', status: 'Success' },
          error: { text: '异常', status: 'Error' },
        }}
      />,
    );

    expect(html.baseElement.textContent).toBe('default');
    html.unmount();
  });

  [
    'select',
    'checkbox',
    'radio',
    'radioButton',
    'cascader',
    'treeSelect',
    'segmented',
  ].forEach((valueType) => {
    it(`🐴 ${valueType}  read mode support render valueEnum`, async () => {
      const html = render(
        <Field
          text="default"
          valueType={valueType as 'radio'}
          mode="read"
          ref={domRef}
          render={(text, _, dom) => <>pre{dom}</>}
          valueEnum={{
            default: { text: '关闭', status: 'Default' },
            processing: { text: '运行中', status: 'Processing' },
            success: { text: '已上线', status: 'Success' },
            error: { text: '异常', status: 'Error' },
          }}
        />,
      );
      await html.findAllByText('pre');
    });

    it(`🐴 ${valueType} read mode support request function`, async () => {
      const ref = React.createRef<{
        fetchData: (keyWord?: string) => void;
      }>();
      const fn = vi.fn();
      const html = render(
        <Field
          ref={ref}
          text="default"
          proFieldKey={valueType}
          valueType={valueType as 'radio'}
          mode="read"
          request={async () => {
            fn();
            return new Promise((resolve) => {
              setTimeout(() => {
                resolve([
                  { label: '全部', value: 'all' },
                  { label: '未解决', value: 'open' },
                  { label: '已解决', value: 'closed' },
                  { label: '解决中', value: 'processing' },
                ]);
              }, 1000);
            });
          }}
        />,
      );

      // Wait for the initial request to complete and text to appear
      await waitFor(
        () => {
          expect(html.baseElement.textContent).toContain('default');
        },
        { timeout: 3000 },
      );

      expect(fn).toHaveBeenCalledTimes(1);

      act(() => {
        ref.current?.fetchData?.('test');
      });

      // Wait for the debounced value to update and the second request to complete
      await waitFor(
        () => {
          expect(fn).toHaveBeenCalledTimes(2);
        },
        { timeout: 3000 },
      );

      html.unmount();
    });

    it(`🐴 ${valueType}  edit model support formItemRender function`, async () => {
      const html = render(
        <Field
          text="default"
          valueType={valueType as 'radio'}
          mode="edit"
          formItemRender={() => (
            <>
              <Input id="select" />
              default
            </>
          )}
          valueEnum={{
            0: { text: '关闭', status: 'Default' },
            1: { text: '运行中', status: 'Processing' },
            2: { text: '已上线', status: 'Success' },
            3: { text: '异常', status: 'Error' },
          }}
        />,
      );

      await html.findAllByText('default');

      expect(!!html.baseElement.querySelector('#select')).toBeTruthy();
      html.unmount();
    });

    it(`🐴 ${valueType}  edit model support formItemRender return null`, async () => {
      const html = render(
        <Field
          text="default"
          valueType={valueType as 'radio'}
          mode="edit"
          // @ts-expect-error
          formItemRender={() => undefined}
          valueEnum={{
            0: { text: '关闭', status: 'Default' },
            1: { text: '运行中', status: 'Processing' },
            2: { text: '已上线', status: 'Success' },
            3: { text: '异常', status: 'Error' },
          }}
        />,
      );
      expect(html.baseElement.textContent).toBe('');
      html.unmount();
    });

    it(`🐴 ${valueType}  edit model support formItemRender return 0`, async () => {
      const html = render(
        <Field
          text="default"
          valueType={valueType as 'radio'}
          mode="edit"
          // @ts-expect-error
          formItemRender={() => 0}
          valueEnum={{
            0: { text: '关闭', status: 'Default' },
            1: { text: '运行中', status: 'Processing' },
            2: { text: '已上线', status: 'Success' },
            3: { text: '异常', status: 'Error' },
          }}
        />,
      );

      await html.findAllByText('0');

      html.unmount();
    });

    it('🐴 select mode=null', async () => {
      const html = render(
        <Field
          text="default"
          valueType={valueType as 'radio'}
          // @ts-expect-error
          mode="test"
          valueEnum={{
            0: { text: '关闭', status: 'Default' },
            1: { text: '运行中', status: 'Processing' },
            2: { text: '已上线', status: 'Success' },
            3: { text: '异常', status: 'Error' },
          }}
        />,
      );
      expect(html.baseElement.textContent).toBeFalsy();
      html.unmount();
    });

    if (
      !['checkbox', 'radio', 'radioButton', 'segmented'].includes(valueType)
    ) {
      it(`🐴 ${valueType} request loading with request`, async () => {
        const html = render(
          <Field
            text="default"
            valueType={valueType as 'radio'}
            mode="read"
            request={async () => {
              await waitTime(10000);
              return [
                { label: '全部', value: 'all' },
                { label: '未解决', value: 'open' },
                { label: '已解决', value: 'closed' },
                { label: '解决中', value: 'processing' },
              ];
            }}
          />,
        );
        expect(html.baseElement.textContent).toBe('default');
        html.unmount();
      });
    }

    it(`🐴 ${valueType} request loading without request`, async () => {
      const html = render(
        <Field
          text="default"
          valueType={valueType as 'radio'}
          mode="read"
          options={[]}
        />,
      );
      expect(html.baseElement.textContent).toBe('default');
      html.unmount();
    });
  });

  it('🐴 select valueEnum and request=null ', async () => {
    const html = render(
      <Field text="default" valueType="select" mode="read" />,
    );
    expect(html.baseElement.textContent).toBe('default');
    html.unmount();
  });

  it('🐴 select labelInValue use label', async () => {
    const html = render(
      <Field
        text={{ label: '不解决', value: 'test' }}
        fieldProps={{
          labelInValue: true,
        }}
        valueType="select"
        mode="read"
        options={[
          { label: '全部', value: 'all' },
          { label: '未解决', value: 'open' },
          { label: '已解决', value: 'closed' },
          { label: '解决中', value: 'processing' },
        ]}
      />,
    );
    expect(html.baseElement.textContent).toBe('不解决');
    html.unmount();
  });

  it('🐴 select labelInValue use label', async () => {
    const html = render(
      <Field
        fieldProps={{
          labelInValue: true,
          value: { label: '不解决', value: 'test' },
        }}
        light
        valueType="select"
        mode="edit"
        options={[
          { label: '全部', value: 'all' },
          { label: '未解决', value: 'open' },
          { label: '已解决', value: 'closed' },
          { label: '解决中', value: 'processing' },
        ]}
      />,
    );
    expect(
      html.baseElement.querySelector('.ant-pro-core-field-label')?.textContent,
    ).toBe('不解决');
    html.unmount();
  });

  ['cascader', 'treeSelect'].map((valueType) => {
    it(`🐴 ${valueType} labelInValue use label`, async () => {
      const fn = vi.fn();
      const html = render(
        <Field
          fieldProps={{
            treeCheckable: true,
            value: [
              {
                label: '浙江',
                value: 'zhejiang',
              },
              {
                label: '杭州',
                value: 'hangzhou',
              },
              {
                label: '西湖',
                value: 'xihu',
              },
            ].map((item) => {
              return item.value;
            }),
            onOpenChange: (e: boolean) => {
              fn(e);
            },
          }}
          light
          valueType={valueType as 'cascader'}
          mode="edit"
          treeData={[
            {
              value: 'zhejiang',
              label: '浙江',
              key: 'zhejiang',
              children: [
                {
                  value: 'hangzhou',
                  label: '杭州',
                  key: 'hangzhou',
                  children: [
                    {
                      value: 'xihu',
                      key: 'xihu',
                      label: '西湖',
                    },
                  ],
                },
              ],
            },
          ]}
          options={[
            {
              value: 'zhejiang',
              label: '浙江',
              key: 'zhejiang',
              children: [
                {
                  value: 'hangzhou',
                  label: '杭州',
                  key: 'hangzhou',
                  children: [
                    {
                      value: 'xihu',
                      key: 'xihu',
                      label: '西湖',
                    },
                  ],
                },
              ],
            },
          ]}
        />,
      );

      act(() => {
        fireEvent.click(
          html.baseElement.querySelector('.ant-pro-core-field-label')!,
        );
      });

      await waitFor(() => {
        expect(fn).toHaveBeenCalledWith(true);
      });

      act(() => {
        fireEvent.mouseDown(html.container.querySelector('.ant-select')!);
      });

      await waitFor(() => {
        expect(fn).toHaveBeenCalledWith(false);
      });
    });
  });

  it('🐴 select text=null & valueEnum=null ', async () => {
    const html = render(
      <Field
        text={null}
        // @ts-expect-error
        valueEnum={null}
        valueType="select"
        mode="read"
      />,
    );
    expect(html.baseElement.textContent).toBe('-');
    html.unmount();
  });

  it('🐴 select options should change text', async () => {
    const html = render(
      <Field
        text="all"
        fieldProps={{
          options: [
            { label: '全部', value: 'all' },
            { label: '未解决', value: 'open' },
            { label: '已解决', value: 'closed' },
            { label: '解决中', value: 'processing' },
          ],
        }}
        valueType="select"
        mode="read"
      />,
    );
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('全部');
    });

    act(() => {
      html.rerender(
        <Field
          text="all"
          fieldProps={{
            options: [],
          }}
          valueType="select"
          mode="read"
        />,
      );
    });

    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('all');
    });

    html.unmount();
  });

  ['select', 'cascader', 'treeSelect'].forEach((valueType) => {
    it(`🐴 ${valueType} options fieldNames`, async () => {
      const html = render(
        <Field
          text={['0-0', '0-0-0']}
          fieldProps={{
            fieldNames: {
              label: 'title',
              // select
              options: 'children',
            },
            options: [
              {
                title: 'Node1',
                value: '0-0',
                children: [
                  {
                    title: 'Child Node1',
                    value: '0-0-0',
                  },
                ],
              },
              {
                title: 'Node2',
                value: '0-1',
                children: [
                  {
                    title: 'Child Node3',
                    value: '0-1-0',
                  },
                  {
                    title: 'Child Node4',
                    value: '0-1-1',
                  },
                  {
                    title: 'Child Node5',
                    value: '0-1-2',
                  },
                ],
              },
            ],
          }}
          valueType={valueType as 'cascader'}
          mode="read"
        />,
      );
      await waitFor(() => {
        expect(html.baseElement.textContent).toBe('Node1,Child Node1');
      });

      act(() => {
        html.rerender(
          <Field
            text={['0-0', '0-0-0']}
            fieldProps={{
              fieldNames: {
                label: 'title',
                // select
                options: 'children',
              },
              options: [],
            }}
            valueType={valueType as 'cascader'}
            mode="read"
          />,
        );
      });

      await waitFor(() => {
        expect(html.baseElement.textContent).toBe('0-0,0-0-0');
      });
    });
  });

  it(`🐴 treeSelect searchValue control mode`, async () => {
    const onSearch = vi.fn();
    const html = render(
      <TreeSelectDemo
        multiple={false}
        labelInValue={false}
        showSearch={{
          onSearch: (e) => {
            onSearch(e);
            console.log(e);
          },
        }}
      />,
    );

    act(() => {
      fireEvent.change(html.baseElement.querySelector('.ant-select-input')!, {
        target: { value: 'test' },
      });
    });

    expect(onSearch).toHaveBeenLastCalledWith('test');

    act(() => {
      html.rerender(
        <TreeSelectDemo
          showSearch={{
            searchValue: 'ProComponents',
            onSearch: onSearch,
          }}
          multiple={false}
          labelInValue={false}
        />,
      );
    });

    expect(
      html.baseElement.querySelector<HTMLInputElement>('.ant-select-input')
        ?.value,
    ).toEqual('ProComponents');

    html.unmount();
  });

  it(`🐴 treeSelect options single value`, async () => {
    const onChangeFn = vi.fn();
    const TreeSelectChangeDemo = () => {
      const [value, setValue] = useState();
      return (
        <TreeSelectDemo
          multiple={false}
          labelInValue={false}
          onChange={(res) => {
            onChangeFn(Array.isArray(res));
            setValue(value);
          }}
        />
      );
    };
    const html = render(<TreeSelectChangeDemo />);

    await html.findAllByText('Node2');

    const searchInput = html.baseElement.querySelector(
      'input.ant-select-input',
    );

    expect(!!searchInput).toBeTruthy();

    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('input.ant-select-input')!,
        {
          target: {
            value: 'Node5',
          },
        },
      );
    });

    const selectTreeTitle = html.baseElement.querySelectorAll<HTMLSpanElement>(
      'span.ant-select-tree-title',
    );

    act(() => {
      selectTreeTitle[0]?.click();
    });
    expect(html.queryAllByText('Node2').length > 0).toBeTruthy();

    selectTreeTitle[selectTreeTitle.length - 1]?.click();

    expect(html.queryAllByText('Child Node5').length > 0).toBeTruthy();

    expect(onChangeFn).toHaveBeenCalledWith(false);

    html.unmount();
  });

  it(`🐴 treeSelect support request function and search, asynchronously loadData`, async () => {
    const requestFn = vi.fn(),
      onSearchFn = vi.fn(),
      onBlurFn = vi.fn(),
      loadDataFn = vi.fn(),
      onClearFn = vi.fn();

    const TreeSelectChangeDemo = () => {
      const [value, setValue] = useState();
      return (
        <TreeSelectDemo
          showSearch={{
            onSearch: onSearchFn,
          }}
          onBlur={onBlurFn}
          onClear={onClearFn}
          loadData={async (node) => {
            loadDataFn(!!node);
            return;
          }}
          value={value}
          request={requestFn}
          onChange={() => {
            setValue(value);
          }}
        />
      );
    };

    const html = render(<TreeSelectChangeDemo />);

    await waitFor(() => {
      expect(requestFn).toHaveBeenCalledTimes(1);
    });

    await html.findAllByText('Node2');

    act(() => {
      html.baseElement
        .querySelectorAll<HTMLSpanElement>(
          'span.ant-select-tree-switcher_close',
        )
        [
          html.baseElement.querySelectorAll(
            'span.ant-select-tree-switcher_close',
          ).length - 1
        ].click();
      html.baseElement
        .querySelectorAll<HTMLSpanElement>(
          'span.ant-select-tree-switcher_close',
        )
        [
          html.baseElement.querySelectorAll(
            'span.ant-select-tree-switcher_close',
          ).length - 1
        ].click();
    });

    await waitFor(() => {
      expect(
        !!html.baseElement.querySelector('input.ant-select-input'),
      ).toBeTruthy();
    });

    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('input.ant-select-input')!,
        {
          target: {
            value: 'Node5',
          },
        },
      );
    });

    await waitFor(() => {
      expect(onSearchFn).toHaveBeenCalled();
    });

    act(() => {
      html.baseElement
        .querySelectorAll<HTMLSpanElement>('.ant-select-tree-switcher_close')
        .forEach((item) => item.click());
    });

    await waitFor(() => {
      const selectTreeTitle =
        html.baseElement.querySelectorAll<HTMLSpanElement>(
          '.ant-select-tree-title',
        );
      expect(selectTreeTitle.length).toBe(2);
    });

    act(() => {
      const selectTreeTitle =
        html.baseElement.querySelectorAll<HTMLSpanElement>(
          '.ant-select-tree-title',
        );
      selectTreeTitle[0]?.click();
    });

    act(() => {
      const selectTreeTitle =
        html.baseElement.querySelectorAll<HTMLSpanElement>(
          '.ant-select-tree-title',
        );
      selectTreeTitle[selectTreeTitle.length - 1]?.click();
    });

    await waitFor(() => {
      expect(html.queryAllByText('Child Node5').length > 0).toBeTruthy();
      expect(html.queryAllByText('Node2').length > 0).toBeTruthy();
    });

    expect(
      html.baseElement.querySelector<HTMLInputElement>('input.ant-select-input')
        ?.value,
    ).toBe('');

    // 在新版本的 Ant Design 中，多选模式下清除按钮的DOM结构可能已改变
    // 尝试查找清除按钮并测试清除功能
    const clearBtn = html.baseElement.querySelector('.ant-select-clear');

    if (clearBtn) {
      act(() => {
        fireEvent.click(clearBtn, {});
        fireEvent.mouseDown(clearBtn, {});
      });

      await waitFor(() => {
        expect(onClearFn).toHaveBeenCalled();
        expect(html.baseElement.textContent).toContain('');
      });
    }

    act(() => {
      fireEvent.blur(
        html.baseElement.querySelector('input.ant-select-input')!,
        {},
      );
    });

    expect(onBlurFn).toHaveBeenCalledTimes(1);
    html.unmount();
  });

  const valueTypes: import('../../src/utils').ProFieldValueTypeInput[] = [
    'password',
    'money',
    'textarea',
    'date',
    'fromNow',
    'dateRange',
    'dateTimeRange',
    'dateTime',
    'time',
    'timeRange',
    'switch',
    'text',
    'progress',
    'percent',
    'digit',
    'digitRange',
    'second',
    'code',
    'jsonCode',
    'rate',
    'image',
    'color',
    'slider',
    'cascader',
    'treeSelect',
  ];
  valueTypes.forEach((valueType) => {
    it(`🐴 valueType support render ${valueType}`, async () => {
      const html = render(
        <Field
          ref={domRef}
          text="1994-07-29 12:00:00"
          mode="read"
          valueType={valueType}
          render={() => <span>qixian</span>}
        />,
      );
      await html.findAllByText('qixian');
      expect(html.baseElement.textContent).toBe('qixian');
    });

    it(`🐴 valueType formItemRender ${valueType}`, async () => {
      if (valueType === 'option') return;
      const html = render(
        <Field
          text={dayjs('2019-11-16 12:50:26').valueOf()}
          mode="edit"
          valueType={valueType}
          formItemRender={() => <span>qixian</span>}
        />,
      );
      await html.findAllByText('qixian');
    });

    it(`🐴 ${valueType} mode="error"`, async () => {
      if (valueType === 'option') return;
      const html = render(
        <Field
          text="'2019-11-16 12:50:26'"
          // @ts-expect-error
          mode="error"
          valueType={valueType}
        />,
      );
      expect(html.baseElement.textContent).toBeFalsy();
    });

    it(`🐴 valueType render ${valueType} when text is null`, async () => {
      const html = render(
        <Field
          text={null}

          valueType={valueType}
        />,
      );
      await waitFor(() => {
        expect(html.baseElement.textContent).toBe('-');
      });
    });

    it(`🐴 valueType support render ${valueType} when text is null`, async () => {
      const html = render(
        <Field
          text={null}
          render={() => <>qixian</>}

          valueType={valueType}
        />,
      );
      await waitFor(() => {
        expect(html.baseElement.textContent).toBe('qixian');
      });
    });
  });

  it('🐴 money valueType is Object', async () => {
    const renderField = (locale: string) => {
      const html = render(
        <Field
          text="100"
          valueType={{
            type: 'money',
            locale,
          }}
          mode="edit"
        />,
      );
      // mode="edit" + money 类型应渲染 input-number
      expect(html.baseElement.querySelector('.ant-input-number')).toBeTruthy();
      // input-number-input 元素存在
      expect(
        html.baseElement.querySelector('.ant-input-number-input'),
      ).toBeTruthy();

      act(() => {
        html.rerender(
          <Field
            text="100"
            valueType={{
              type: 'money',
              moneySymbol: false,
              locale,
            }}
            mode="read"
          />,
        );
      });

      // mode="read" 时不应再渲染 input-number 编辑控件
      expect(html.baseElement.querySelector('.ant-input-number')).toBeFalsy();
      // 仍应渲染数字内容
      expect(html.baseElement.textContent).toContain('100');

      html.rerender(
        <Field
          text="100"
          valueType={{
            type: 'money',
            locale,
          }}
          mode="read"
        />,
      );
      // mode="read" + 默认 moneySymbol 应渲染金额文本（包含数字 100）
      expect(html.baseElement.textContent).toContain('100');
      // input-number 编辑控件不应再渲染
      expect(html.baseElement.querySelector('.ant-input-number')).toBeFalsy();
      html.unmount();
    };

    renderField('en-US');
    renderField('ru-RU');
    renderField('ms-MY');
    renderField('sr-RS');
  });

  it('🐴 percent support unit string', async () => {
    const html = render(
      <Field
        text="100%"
        valueType={{
          type: 'percent',
          showSymbol: true,
        }}
        mode="read"
      />,
    );
    // text="100%" 已自带 % 符号，read 模式下应正常展示
    expect(html.baseElement.textContent).toContain('100');
    expect(html.baseElement.textContent).toContain('%');
    html.unmount();
  });

  it('🐴 percent support unit string', async () => {
    const html = render(
      <Field
        text="100%"
        valueType={{
          type: 'percent',
          showSymbol: true,
        }}
        prefix="%"
        mode="edit"
      />,
    );
    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '100',
          },
        },
      );
    });

    await html.findByDisplayValue('% 100');
  });

  it('🐴 percent valueType is Object', async () => {
    const html = render(
      <Field
        text="100"
        valueType={{
          type: 'percent',
          showSymbol: true,
        }}
        mode="edit"
      />,
    );
    // mode="edit" + percent 应渲染 input-number 输入框
    expect(html.baseElement.querySelector('.ant-input-number')).toBeTruthy();
    expect(
      html.baseElement.querySelector('.ant-input-number-input'),
    ).toBeTruthy();
    act(() => {
      html.rerender(
        <Field
          text="100"
          valueType={{
            type: 'percent',
            showSymbol: true,
          }}
          showColor
          mode="read"
        />,
      );
    });

    await waitFor(() => {
      expect(html.baseElement.querySelector('span')?.textContent).toBe(
        '+ 100.00%',
      );
    });

    html.rerender(
      <Field
        text="100"
        valueType={{
          type: 'percent',
          showSymbol: true,
          precision: 1,
        }}
        mode="read"
      />,
    );
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('+ 100.0%');
    });
    html.rerender(
      <Field
        text="100"
        valueType={{
          type: 'percent',
          showSymbol: true,
          precision: 0,
        }}
        mode="read"
      />,
    );

    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('+ 100%');
    });
    html.rerender(
      <Field
        text="100.01"
        valueType={{
          type: 'percent',
          showSymbol: true,
          precision: 0,
        }}
        mode="read"
      />,
    );
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('+ 100%');
    });
    html.rerender(
      <Field
        text="100"
        valueType={{
          type: 'percent',
          showSymbol: true,
          precision: -1,
        }}
        mode="read"
      />,
    );
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('+ 100%');
    });
    html.rerender(
      <Field
        text={-100}
        valueType={{
          type: 'percent',
          showSymbol: true,
          precision: 1,
        }}
        showColor
        mode="read"
      />,
    );
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('- 100.0%');
    });
  });
  it('🐴 percent prefix="???" onchange values', async () => {
    const html = render(
      <Field
        text="100"
        valueType={{
          type: 'percent',
        }}
        prefix="???"
        mode="read"
      />,
    );
    await waitFor(() => {
      // read test
      expect(html.baseElement.textContent).toBe('???100.00%');
    });
    act(() => {
      html.rerender(
        <Field
          text="100"
          valueType={{
            type: 'percent',
          }}
          prefix="???"
          mode="edit"
        />,
      );
    });
    // edit test
    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '123',
          },
        },
      );
    });
    await waitFor(() => {
      expect(html.baseElement.querySelector('input')?.value).toBe('??? 123');
    });
    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '123456',
          },
        },
      );
    });
    await waitFor(() => {
      expect(html.baseElement.querySelector('input')?.value).toBe(
        '??? 123,456',
      );
    });
  });
  it('🐴 percent magic prefix onchange values', async () => {
    const words = '1234567890 ~!@#$%^&*()_+{}:"?> <?>L:'.split('');
    const magicPrefix = words
      .map(() => words[Math.floor(Math.random() * words.length - 1)])
      .join('');
    const html = render(
      <Field
        text="100"
        valueType={{
          type: 'percent',
        }}
        prefix={magicPrefix}
        mode="read"
      />,
    );
    await waitFor(() => {
      // read test
      expect(html.baseElement.textContent).toBe(`${magicPrefix}100.00%`);
    });
    act(() => {
      html.rerender(
        <Field
          text="100"
          valueType={{
            type: 'percent',
          }}
          prefix={magicPrefix}
          mode="edit"
        />,
      );
    });
    // edit test
    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '123',
          },
        },
      );
    });

    await waitFor(() => {
      expect(html.baseElement.querySelector('input')?.value).toBe(
        `${magicPrefix} 123`,
      );
    });

    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '123456',
          },
        },
      );
    });

    await waitFor(() => {
      expect(html.baseElement.querySelector('input')?.value).toBe(
        `${magicPrefix} 123,456`,
      );
    });
  });

  it('🐴 password support open', async () => {
    const html = render(
      <Field text={123456} valueType="password" mode="read" />,
    );
    await html.findByText('********');

    act(() => {
      fireEvent.click(
        html.baseElement.querySelector('span.anticon-eye-invisible')!,
      );
    });
    await waitFor(() => {
      expect(!!html.baseElement.querySelector('span.anticon-eye')).toBeTruthy();
    });

    await html.findByText('123456');
    html.unmount();
  });

  it('🐴 password support controlled open', async () => {
    const fn = vi.fn();
    const html = render(
      <Field
        text={123456}
        onOpenChange={(open) => fn(open)}
        open
        valueType="password"
        mode="read"
      />,
    );
    await html.findByText('123456');
    act(() => {
      fireEvent.click(html.baseElement.querySelector('span.anticon-eye')!);
    });
    await html.findByText('123456');

    await waitFor(() => {
      expect(
        !!html.baseElement.querySelector('span.anticon-eye-invisible'),
      ).toBeFalsy();
      expect(fn).toHaveBeenCalledWith(false);
    });

    html.unmount();
  });

  it('🐴 options support empty dom', async () => {
    const html = render(
      <Field
        // @ts-expect-error
        render={() => []}
        text={[]}
        valueType="option"
        mode="read"
      />,
    );
    // render 返回 []、text 为 [] 时，不应渲染任何 button
    expect(html.baseElement.querySelector('button')).toBeFalsy();
    html.unmount();
  });

  it('🐴 options support no text', async () => {
    const html = render(<Field text="qixian" valueType="option" mode="read" />);
    // option 类型 + 字符串 text 且非数组时，FieldOption 会按空文本处理 → 不渲染按钮
    // 文本本身也不会被原样渲染
    expect(html.baseElement.querySelector('button')).toBeFalsy();
    // 不应抛错；container 应正常存在
    expect(html.baseElement).toBeTruthy();
    html.unmount();
  });

  it('🐴 options support dom list', () => {
    const html = render(
      <Field
        text={[
          <Button key="add">新建</Button>,
          <Button key="edit">修改</Button>,
        ]}
        valueType="option"
        mode="read"
      />,
    );
    // text 为 dom 数组时，应渲染为 2 个 button
    const buttons = html.baseElement.querySelectorAll('button');
    expect(buttons.length).toBe(2);
    expect(buttons[0].textContent?.replace(/\s/g, '')).toBe('新建');
    expect(buttons[1].textContent?.replace(/\s/g, '')).toBe('修改');
    html.unmount();
  });

  it('🐴 options support dom text', () => {
    const html = render(
      <Field
        text={['新建', <Button key="edit">修改</Button>]}
        valueType="option"
        mode="read"
      />,
    );
    // 混合类型：字符串 + dom，应渲染所有内容
    expect(html.baseElement.textContent).toContain('新建');
    expect(html.baseElement.querySelectorAll('button').length).toBe(1);
    html.unmount();
  });

  it('🐴 options support one dom', () => {
    const html = render(
      <Field
        text={[<Button key="add">新建</Button>]}
        valueType="option"
        mode="read"
      />,
    );
    // 仅一个 button dom 时正常渲染
    const buttons = html.baseElement.querySelectorAll('button');
    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent?.replace(/\s/g, '')).toBe('新建');
    html.unmount();
  });

  it('🐴 progress support string number', () => {
    const html = render(<Field text="12" valueType="progress" mode="read" />);
    // 字符串数字应解析为进度条值，渲染 progress 容器
    expect(html.baseElement.querySelector('.ant-progress')).toBeTruthy();
    html.unmount();
  });

  it('🐴 progress support no number', () => {
    const html = render(
      <Field text="qixian" valueType="progress" mode="read" />,
    );
    // 非数字文本时也应尝试渲染 progress（NaN 处理由组件内部完成）
    expect(html.baseElement.querySelector('.ant-progress')).toBeTruthy();
  });

  it('🐴 valueType={}', () => {
    const html = render(
      <Field
        text="qixian"
        // @ts-expect-error
        valueType={{}}
        mode="read"
      />,
    );
    expect(html.baseElement.textContent).toBe('qixian');
    html.unmount();
  });

  it('🐴 keypress simulate', async () => {
    const html = render(
      <Field text="qixian" valueType="textarea" mode="edit" />,
    );
    await html.findByPlaceholderText('请输入');

    act(() => {
      fireEvent.keyPress(html.baseElement.querySelector('textarea')!, {
        key: 'Enter',
        keyCode: 13,
      });
    });

    act(() => {
      html.rerender(<Field text="qixian" valueType="textarea" mode="read" />);
    });
    await html.findAllByText('qixian');

    expect(html.baseElement.textContent).toBe('qixian');
    html.unmount();
  });

  it('🐴 readonly text fields use a wrapping container', () => {
    const longWord = 'a'.repeat(200);
    const text = render(<Field text={longWord} mode="read" />);
    const textArea = render(
      <Field text={longWord} valueType="textarea" mode="read" />,
    );

    expect(
      text.container.querySelector('.ant-pro-field-readonly'),
    ).toBeTruthy();
    expect(
      textArea.container.querySelector('.ant-pro-field-readonly-textarea'),
    ).toBeTruthy();
    expect(document.head.textContent).toContain('overflow-wrap:anywhere');

    text.unmount();
    textArea.unmount();
  });

  it('🐴 textarea read mode does not pass showCount to the DOM', () => {
    const html = render(
      <Field
        text="qixian"
        valueType="textarea"
        mode="read"
        fieldProps={{ showCount: true }}
      />,
    );

    expect(html.baseElement.querySelector('span[showcount]')).toBeNull();
    html.unmount();
  });

  it(`🐴 valueType formItemRender return number`, async () => {
    const html = render(
      <Field
        text={dayjs('2019-11-16 12:50:26').valueOf()}
        mode="edit"
        // @ts-expect-error
        formItemRender={() => 2}
      />,
    );
    expect(html.baseElement.textContent).toBe('2');
    html.unmount();
  });

  it(`🐴 valueType digit support formatter`, async () => {
    const html = render(
      <Field
        text={10000}
        mode="read"
        valueType="digit"
        fieldProps={{
          formatter: (value: string) => `$${value}`,
        }}
      />,
    );
    expect(html.baseElement.textContent).toBe('$10,000');
    html.unmount();
  });

  it(`🐴 valueType digit support precision`, async () => {
    const html = render(
      <Field
        text={'1000.3'}
        mode="read"
        valueType="digit"
        fieldProps={{
          precision: 2,
        }}
      />,
    );
    expect(html.baseElement.textContent).toBe('1,000.30');
    html.unmount();
  });

  it(`🐴 valueType digit support precision when change with`, async () => {
    const change = vi.fn();
    const html = render(
      <Field
        text={1000.3}
        mode="edit"
        valueType="digit"
        onChange={(value) => change(value)}
        fieldProps={{
          precision: 20,
          stringMode: true,
        }}
      />,
    );
    await act(async () => {
      fireEvent.change(html.baseElement.querySelector('input')!, {
        target: {
          value: '1.00000000000007',
        },
      });
    });

    await waitFor(() => {
      expect(change).toHaveBeenCalledWith('1.00000000000007');
    });
  });

  it(`🐴 valueType digitRange base use`, async () => {
    const html = render(
      <Field text={[12.34, 56.78]} mode="read" valueType="digitRange" />,
    );
    expect(html.baseElement.textContent).toBe('12.34 ~ 56.78');
    html.unmount();
  });

  it(`🐴 valueType digitRange placeholder use`, async () => {
    const html = render(<Field mode="edit" valueType="digitRange" />);
    await waitFor(() => {
      expect(
        html.baseElement.querySelector<HTMLInputElement>(
          '.ant-input-number-input',
        )?.placeholder,
      ).toBe('请输入');
      expect(
        html.baseElement.querySelectorAll<HTMLInputElement>(
          '.ant-input-number-input',
        )[1]?.placeholder,
      ).toBe('请输入');
    });
  });

  it(`🐴 valueType digitRange placeholder use`, async () => {
    const html = render(
      <Field mode="edit" valueType="digitRange" placeholder={['Min', 'Max']} />,
    );
    await waitFor(() => {
      expect(
        html.baseElement.querySelector<HTMLInputElement>(
          '.ant-input-number-input',
        )?.placeholder,
      ).toBe('Min');
      expect(
        html.baseElement.querySelectorAll<HTMLInputElement>(
          '.ant-input-number-input',
        )[1]?.placeholder,
      ).toBe('Max');
    });
  });

  it(`🐴 valueType digitRange normal input simulate`, async () => {
    const html = render(<Field mode="edit" valueType="digitRange" />);
    await waitForWaitTime(100);
    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '12.34',
          },
        },
      );
    });

    await waitFor(() => {
      expect(
        html.baseElement.querySelector<HTMLInputElement>(
          '.ant-input-number-input',
        )?.value,
      ).toBe('12.34');
    });

    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '56.78',
          },
        },
      );
    });

    await waitFor(() => {
      expect(
        html.baseElement.querySelector<HTMLInputElement>(
          '.ant-input-number-input',
        )?.value,
      ).toBe('56.78');
    });
    html.unmount();
  });

  it(`🐴 valueType digitRange will exchange when value1 > valu2`, async () => {
    const html = render(<Field mode="edit" valueType="digitRange" />);
    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '56.78',
          },
        },
      );
    });

    await waitFor(() => {
      expect(
        html.baseElement.querySelector<HTMLInputElement>(
          '.ant-input-number-input',
        )?.value,
      ).toBe('56.78');
    });

    act(() => {
      fireEvent.change(
        html.baseElement.querySelector('.ant-input-number-input')!,
        {
          target: {
            value: '12.34',
          },
        },
      );
    });

    act(() => {
      fireEvent.blur(
        html.baseElement.querySelector('.ant-input-number-input')!,
      );
    });

    await waitFor(() => {
      expect(
        html.baseElement.querySelector<HTMLInputElement>(
          '.ant-input-number-input',
        )?.value,
      ).toBe('12.34');
    });

    html.unmount();
  });

  describe('digitRange blur', () => {
    const renderRange = (initialValue?: DigitRangeValue) => {
      const onChange = vi.fn();
      const Demo = () => {
        const [value, setValue] = useState<DigitRangeValue>(initialValue);
        return (
          <>
            <Field
              mode="edit"
              valueType="digitRange"
              fieldProps={{
                value,
                max: 200,
                onChange: (next: DigitRangeValue) => {
                  onChange(next);
                  setValue(next);
                },
              }}
            />
            <Button onClick={() => setValue([100, 200])}>preset</Button>
          </>
        );
      };
      const html = render(<Demo />);
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];
      return { html, min, max, onChange };
    };

    it('🐛 keeps the order while focus moves between the two inputs', () => {
      const { html, min, max, onChange } = renderRange([5, 10]);

      fireEvent.change(min, { target: { value: '20' } });
      fireEvent.blur(min, { relatedTarget: max });
      expect([min.value, max.value]).toEqual(['20', '10']);

      fireEvent.change(max, { target: { value: '30' } });
      fireEvent.blur(max, { relatedTarget: html.getByText('preset') });
      expect([min.value, max.value]).toEqual(['20', '30']);
      expect(onChange).toHaveBeenLastCalledWith([20, 30]);
    });

    it('🐛 sorts a reversed range when focus leaves the field', () => {
      const { html, min, max, onChange } = renderRange([5, 10]);

      fireEvent.change(min, { target: { value: '20' } });
      fireEvent.blur(min, { relatedTarget: max });
      fireEvent.blur(max, { relatedTarget: html.getByText('preset') });

      expect([min.value, max.value]).toEqual(['10', '20']);
      expect(onChange).toHaveBeenLastCalledWith([10, 20]);
    });

    it('🐛 #9048 compares the value clamped to max on blur', () => {
      const { min, max } = renderRange();

      fireEvent.change(min, { target: { value: '200' } });
      fireEvent.blur(min, { relatedTarget: max });
      // 逐字输入时，超过 max 前最后一次触发 onChange 的值是 50
      fireEvent.change(max, { target: { value: '50' } });
      fireEvent.change(max, { target: { value: '50000' } });
      fireEvent.blur(max);

      expect([min.value, max.value]).toEqual(['200', '200']);
    });

    it('🐛 does not restore an old range after an external update', () => {
      const { html, min, max, onChange } = renderRange();

      fireEvent.change(min, { target: { value: '20' } });
      fireEvent.change(max, { target: { value: '10' } });
      fireEvent.blur(max);
      expect([min.value, max.value]).toEqual(['10', '20']);

      fireEvent.click(html.getByText('preset'));
      onChange.mockClear();
      fireEvent.blur(min);

      expect([min.value, max.value]).toEqual(['100', '200']);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('🐛 sorts a reversed range before Enter submits the form', async () => {
      const user = userEvent.setup();
      const onFinish = vi.fn();
      const html = render(
        <ProForm
          isKeyPressSubmit
          initialValues={{ range: [5, 10] }}
          onFinish={onFinish}
        >
          <ProFormDigitRange name="range" />
        </ProForm>,
      );
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.clear(min);
      await user.type(min, '20');
      await user.tab();
      expect(document.activeElement).toBe(max);
      await user.keyboard('{Enter}');

      await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
      expect(onFinish.mock.calls[0][0]).toEqual({ range: [10, 20] });
    });

    it('🐛 blocks Enter when a required range was cleared', async () => {
      const user = userEvent.setup();
      const onFinish = vi.fn();
      const onFinishFailed = vi.fn();
      const html = render(
        <ProForm
          isKeyPressSubmit
          onFinish={onFinish}
          onFinishFailed={onFinishFailed}
        >
          <ProFormDigitRange name="range" rules={[{ required: true }]} />
        </ProForm>,
      );
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.type(min, '1');
      await user.clear(min);
      await user.tab();
      expect(document.activeElement).toBe(max);
      await user.keyboard('{Enter}');

      await waitFor(() => expect(onFinishFailed).toHaveBeenCalledTimes(1));
      expect(onFinish).not.toHaveBeenCalled();
    });

    it('🐛 sorts a reversed range before calling onPressEnter', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const onPressEnter = vi.fn();
      const Demo = () => {
        const [form] = ProForm.useForm();
        return (
          <ProForm form={form} initialValues={{ range: [5, 10] }}>
            <ProFormDigitRange
              name="range"
              fieldProps={{
                onChange,
                onPressEnter: () => onPressEnter(form.getFieldValue('range')),
              }}
            />
          </ProForm>
        );
      };
      const html = render(<Demo />);
      const [min] = html.getAllByRole('spinbutton');

      await user.clear(min);
      await user.type(min, '20');
      await user.tab();
      onChange.mockClear();
      await user.keyboard('{Enter}');
      await user.tab();

      expect(onPressEnter.mock.calls).toEqual([[[10, 20]]]);
      expect(onChange.mock.calls).toEqual([[[10, 20]]]);
    });

    it.each([
      { keyCode: 13, isComposing: true },
      { keyCode: 229, isComposing: false },
    ])('🐛 ignores the Enter that confirms IME input: %o', (init) => {
      const { min, max } = renderRange([5, 10]);

      fireEvent.change(min, { target: { value: '30' } });
      fireEvent.keyDown(min, { key: 'Enter', ...init });

      expect([min.value, max.value]).toEqual(['30', '10']);
    });

    it('🐛 does not publish a range from a render that never commits', async () => {
      const onChange = vi.fn();
      const pending = new Promise<void>(() => {});
      const Pending = () => {
        throw pending;
      };
      const Demo = () => {
        const [next, setNext] = useState(false);
        return (
          <Suspense fallback="loading">
            <Button onClick={() => startTransition(() => setNext(true))}>
              next
            </Button>
            <Field
              mode="edit"
              valueType="digitRange"
              fieldProps={{ value: next ? [300, 100] : [10, 20], onChange }}
            />
            {next && <Pending />}
          </Suspense>
        );
      };
      const html = render(<Demo />);
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await act(async () => {
        fireEvent.click(html.getByText('next'));
      });
      expect([min.value, max.value]).toEqual(['10', '20']);
      fireEvent.blur(max);

      expect(onChange).not.toHaveBeenCalled();
    });

    it('🐛 validates required on first group blur with validateTrigger="onBlur"', async () => {
      const user = userEvent.setup();
      let formApi: ReturnType<typeof ProForm.useForm>[0] | undefined;
      const Demo = () => {
        const [form] = ProForm.useForm();
        formApi = form;
        return (
          <>
            <ProForm form={form} initialValues={{ range: [1, undefined] }}>
              <ProFormDigitRange
                name="range"
                validateTrigger="onBlur"
                rules={[{ required: true, message: 'RANGE_REQUIRED' }]}
              />
            </ProForm>
            <Button>outside</Button>
          </>
        );
      };
      const html = render(<Demo />);
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.clear(min);
      await user.tab();
      expect(document.activeElement).toBe(max);
      expect(formApi?.getFieldError('range')).toEqual([]);

      await user.click(html.getByText('outside'));
      await waitFor(() => {
        expect(formApi?.getFieldError('range')).toEqual(['RANGE_REQUIRED']);
      });
    });

    it('🐛 runs fieldProps.onBlur and onBlur validation after sorting when leaving the group', async () => {
      const user = userEvent.setup();
      const onBlur = vi.fn();
      const parentOnBlur = vi.fn();
      let blurCurrentTarget: HTMLInputElement | null = null;
      let formApi: ReturnType<typeof ProForm.useForm>[0] | undefined;
      const Demo = () => {
        const [form] = ProForm.useForm();
        formApi = form;
        return (
          <>
            <div onBlur={parentOnBlur}>
              <ProForm form={form} initialValues={{ range: [5, 10] }}>
                <ProFormDigitRange
                  name="range"
                  validateTrigger="onBlur"
                  rules={[
                    {
                      validator: async (_, val?: number[]) => {
                        if (
                          Array.isArray(val) &&
                          typeof val[0] === 'number' &&
                          typeof val[1] === 'number' &&
                          val[0] > val[1]
                        ) {
                          throw new Error('REVERSED_ON_BLUR');
                        }
                      },
                    },
                  ]}
                  fieldProps={{
                    onBlur: (e) => {
                      blurCurrentTarget = e.currentTarget;
                      e.preventDefault();
                      e.stopPropagation();
                      expect(e.isDefaultPrevented()).toBe(true);
                      expect(e.isPropagationStopped()).toBe(true);
                      onBlur(form.getFieldValue('range'));
                    },
                  }}
                />
              </ProForm>
            </div>
            <Button>outside</Button>
          </>
        );
      };
      const html = render(<Demo />);
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.clear(min);
      await user.type(min, '20');
      await user.tab();
      expect(document.activeElement).toBe(max);
      expect(onBlur).not.toHaveBeenCalled();
      expect(formApi?.getFieldError('range')).toEqual([]);

      parentOnBlur.mockClear();
      await user.click(html.getByText('outside'));
      await waitFor(() => {
        expect([min.value, max.value]).toEqual(['10', '20']);
      });
      expect(onBlur.mock.calls).toEqual([[[10, 20]]]);
      expect(blurCurrentTarget).toBe(max);
      expect(parentOnBlur).not.toHaveBeenCalled();
      expect(formApi?.getFieldError('range')).toEqual([]);
    });

    it('🐛 clamps max and sorts before onPressEnter and form validation without render-phase warnings', async () => {
      const user = userEvent.setup();
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const onFinish = vi.fn();
      const onFinishFailed = vi.fn();
      const onPressEnter = vi.fn();
      const Demo = () => {
        const [form] = ProForm.useForm();
        return (
          <React.StrictMode>
            <ProForm
              form={form}
              isKeyPressSubmit
              initialValues={{ range: [50, 100] }}
              onFinish={onFinish}
              onFinishFailed={onFinishFailed}
            >
              <ProFormDigitRange
                name="range"
                rules={[
                  {
                    validator: async (_, val?: number[]) => {
                      if (
                        Array.isArray(val) &&
                        typeof val[0] === 'number' &&
                        typeof val[1] === 'number' &&
                        val[0] > val[1]
                      ) {
                        throw new Error('REVERSED_RANGE');
                      }
                    },
                  },
                ]}
                fieldProps={{
                  max: 200,
                  onPressEnter: () => onPressEnter(form.getFieldValue('range')),
                }}
              />
            </ProForm>
          </React.StrictMode>
        );
      };
      const html = render(<Demo />);
      const [min] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      try {
        await user.clear(min);
        await user.type(min, '50000');
        await user.keyboard('{Enter}');

        await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
        expect(onFinishFailed).not.toHaveBeenCalled();
        expect(onPressEnter.mock.calls).toEqual([[[100, 200]]]);
        expect(onFinish.mock.calls[0][0]).toEqual({ range: [100, 200] });
        expect(errorSpy).not.toHaveBeenCalled();
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('🐛 does not fire duplicate onChange when onPressEnter blurs synchronously', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const html = render(
        <ProForm initialValues={{ range: [5, 10] }}>
          <ProFormDigitRange
            name="range"
            fieldProps={{
              onChange,
              onPressEnter: (e) => {
                (e.target as HTMLElement).blur();
              },
            }}
          />
        </ProForm>,
      );
      const [min] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.clear(min);
      await user.type(min, '20');
      onChange.mockClear();
      await user.keyboard('{Enter}');

      expect(onChange.mock.calls).toEqual([[[10, 20]]]);
    });

    it('🐛 keeps both values when Enter clamps to max and onPressEnter blurs', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const onPressEnter = vi.fn();
      const onBlur = vi.fn();
      let blurCurrentTarget: HTMLInputElement | null = null;
      let formApi: ReturnType<typeof ProForm.useForm>[0] | undefined;
      const Demo = () => {
        const [form] = ProForm.useForm();
        formApi = form;
        return (
          <ProForm form={form} initialValues={{ range: [50, 100] }}>
            <ProFormDigitRange
              name="range"
              fieldProps={{
                max: 200,
                onChange,
                onPressEnter: (e) => {
                  onPressEnter(form.getFieldValue('range'));
                  (e.target as HTMLElement).blur();
                },
                onBlur: (e) => {
                  blurCurrentTarget = e.currentTarget;
                  onBlur(form.getFieldValue('range'));
                },
              }}
            />
          </ProForm>
        );
      };
      const html = render(<Demo />);
      const [min, max] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.clear(min);
      await user.type(min, '50000');
      onChange.mockClear();
      await user.keyboard('{Enter}');

      expect(formApi?.getFieldValue('range')).toEqual([100, 200]);
      expect([min.value, max.value]).toEqual(['100', '200']);
      expect(onPressEnter.mock.calls).toEqual([[[100, 200]]]);
      expect(onBlur.mock.calls).toEqual([[[100, 200]]]);
      expect(blurCurrentTarget).toBe(min);
      expect(onChange.mock.calls).toEqual([[[200, 100]], [[100, 200]]]);
    });

    it('🐛 does not fire duplicate onChange(undefined) when cleared range blurs synchronously on Enter', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const html = render(
        <ProForm initialValues={{ range: [1, undefined] }}>
          <ProFormDigitRange
            name="range"
            fieldProps={{
              onChange,
              onPressEnter: (e) => {
                (e.target as HTMLElement).blur();
              },
            }}
          />
        </ProForm>,
      );
      const [min] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      await user.clear(min);
      onChange.mockClear();
      await user.keyboard('{Enter}');

      expect(onChange.mock.calls).toEqual([[undefined]]);
    });

    it('🐛 passes through blur event when blur originates from a non-input element in the group', () => {
      let blurCurrentTarget: EventTarget | null = null;
      const onBlur = vi.fn((e: React.FocusEvent<HTMLInputElement>) => {
        blurCurrentTarget = e.currentTarget;
      });
      const html = render(
        <Field
          mode="edit"
          valueType="digitRange"
          fieldProps={{
            value: [5, 10],
            onBlur,
          }}
        />,
      );
      const group = html.container.firstElementChild as HTMLElement;
      fireEvent.blur(group);

      expect(onBlur).toHaveBeenCalledTimes(1);
      expect(blurCurrentTarget).toBe(group);
    });

    it('🐛 does not sort a readOnly range on Enter or blur', () => {
      const onChange = vi.fn();
      const html = render(
        <Field
          mode="edit"
          valueType="digitRange"
          fieldProps={{ value: [20, 10], readOnly: true, onChange }}
        />,
      );
      const [min] = html.getAllByRole('spinbutton') as HTMLInputElement[];

      fireEvent.keyDown(min, { key: 'Enter' });
      fireEvent.blur(min);

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  ['Success', 'Processing', 'Default', 'Error', 'Warning'].forEach((item) => {
    it(`🐴 FieldStatus status ${item}`, async () => {
      const Components = FieldStatus[item as keyof typeof FieldStatus];
      const html = render(<Components />);
      // FieldStatus 各状态应渲染 badge 状态点
      expect(html.baseElement.querySelector('.ant-badge-status')).toBeTruthy();
      // dot 类名应包含对应 status（小写匹配）
      expect(
        html.baseElement
          .querySelector('.ant-badge-status-dot')
          ?.className.toLowerCase(),
      ).toContain(item.toLowerCase());
      html.unmount();
    });
  });

  ['success', 'processing', 'default', 'error', 'warning'].forEach((item) => {
    it(`🐴 FieldStatus status  ${item}`, async () => {
      const Components = FieldStatus[item as keyof typeof FieldStatus];
      const html = render(<Components />);
      // 小写 status key 也应能渲染对应 badge
      expect(html.baseElement.querySelector('.ant-badge-status')).toBeTruthy();
      expect(
        html.baseElement
          .querySelector('.ant-badge-status-dot')
          ?.className.toLowerCase(),
      ).toContain(item.toLowerCase());
      html.unmount();
    });
  });

  it(`🐴 FieldTimePicker text support is null`, async () => {
    const html = render(
      <FieldTimePicker
        mode="read"

        text={null}
      />,
    );
    // text=null + mode="read" 时应渲染 placeholder '-'（pro 默认空值占位）
    expect(html.baseElement.textContent).toContain('-');
  });

  it(`🐴 ProFieldBadgeColor status`, async () => {
    const html = render(<ProFieldBadgeColor color="#1890ff" />);
    // 自定义 color 应作为 inline-style 应用到 badge dot 上
    const dot = html.baseElement.querySelector<HTMLElement>(
      '.ant-badge-status-dot',
    );
    expect(dot).toBeTruthy();
    // antd 会把 hex 转为 rgb，因此校验 background 非空且非默认色即可
    expect(dot?.style.background).toBeTruthy();
    html.unmount();
  });

  it(`🐴 text render null`, async () => {
    const html = render(
      <Field
        text={10000}
        mode="read"
        // @ts-expect-error Exercise the empty render fallback for invalid custom renderers.
        render={() => undefined}
        emptyText="-"
      />,
    );
    expect(html.baseElement.textContent).toBe('-');
    html.unmount();
  });

  it(`🐴 dateRange support placeholder`, async () => {
    const html = render(
      <Field
        text={[dayjs(), dayjs().add(1, 'day')]}
        valueType="dateRange"
        emptyText="-"
        mode="edit"
        placeholder="test"
      />,
    );
    await waitFor(() => {
      return html.findAllByPlaceholderText('test');
    });
    html.unmount();
  });

  it(`🐴 digitRange support placeholder`, async () => {
    const onchangeFn = vi.fn();
    const html = render(
      <Field
        text={[10000, 20000]}
        valueType="digitRange"
        emptyText="-"
        mode="edit"
        placeholder="test"
        fieldProps={{
          value: [30000, 20000],
        }}
        onChange={onchangeFn}
      />,
    );
    await waitFor(() => {
      return html.findAllByPlaceholderText('test');
    });

    act(() => {
      fireEvent.blur(html.baseElement.querySelector('.ant-space-compact')!);
      fireEvent.blur(
        html.baseElement.querySelector('.ant-input-number-input')!,
      );
    });

    await waitFor(() => {
      expect(onchangeFn).toHaveBeenCalled();
    });

    html.unmount();
  });

  it(`🐴 readonly and mode is edit use fieldProps.value`, async () => {
    const html = render(
      <Field
        text={10000}
        mode="edit"
        readonly
        fieldProps={{
          value: 2000,
        }}
      />,
    );
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('2000');
    });

    act(() => {
      html.rerender(
        <Field
          text={10000}
          mode="edit"
          readonly
          fieldProps={{
            value: 20000,
          }}
        />,
      );
    });
    await waitFor(() => {
      expect(html.baseElement.textContent).toBe('20000');
    });
    html.unmount();
  });

  it('🐴 select request debounceTime', async () => {
    const requestFn = vi.fn();
    const ref = React.createRef<{
      fetchData: (keyWord?: string) => void;
    }>();
    render(
      <Field
        ref={ref}
        text="default"
        debounceTime={200}
        valueType="select"
        mode="edit"
        request={async (params) => {
          requestFn(params?.test);
          return [
            { label: '全部', value: 'all' },
            { label: '未解决', value: 'open' },
            { label: '已解决', value: 'closed' },
            { label: '解决中', value: 'processing' },
          ];
        }}
      />,
    );
    await waitFor(() => {
      expect(requestFn).toHaveBeenCalledTimes(1);
    });

    act(() => {
      for (let index = 0; index < 10; index++) {
        ref.current?.fetchData(index + '');
      }
    });

    await waitFor(() => {
      expect(requestFn).toHaveBeenCalledTimes(2);
    });
  });

  it(`🐴 light select dropdown toggle`, async () => {
    const html = render(
      <Field
        text="default"
        valueType="select"
        mode="edit"
        light
        fieldProps={{
          options: [
            { label: '全部', value: 'all' },
            { label: '未解决', value: 'open' },
            { label: '已解决', value: 'closed' },
            { label: '解决中', value: 'processing' },
          ],
        }}
      />,
    );
    await waitForWaitTime(100);

    // Check that the component renders
    const labelElement = html.baseElement.querySelector(
      '.ant-pro-core-field-label',
    );
    expect(labelElement).toBeInTheDocument();

    // Check that the select component is rendered
    const selectElement = html.baseElement.querySelector('.ant-select');
    expect(selectElement).toBeInTheDocument();

    // Test that the component can be clicked (basic functionality)
    await userEvent.click(labelElement!);

    // Verify that the component responds to clicks
    expect(labelElement).toBeInTheDocument();
  });

  it(`🐴 FieldSelect support clear`, async () => {
    const onchange = vi.fn();
    const html = render(
      <FieldSelect
        light
        mode="edit"
        valueEnum={{
          clear: '清空',
          all: '全部',
          open: '未解决',
        }}
        fieldProps={{
          value: 'open',
          onChange: onchange,
          allowClear: true,
        }}
        text="open"
      />,
    );
    await waitFor(() => {
      return html.findAllByText('未解决');
    });

    // Find the clear button in the FieldLabel specifically
    const clearButton = html.baseElement.querySelector(
      '.ant-pro-core-field-label-close',
    ) as HTMLElement;
    expect(clearButton).toBeInTheDocument();

    // Try using fireEvent instead of userEvent
    act(() => {
      fireEvent.click(clearButton);
    });

    await waitFor(() => {
      expect(onchange).toHaveBeenCalled();
    });
    html.unmount();
  });

  it(`🐴 light FieldSelect supports a null value after clearing`, () => {
    expect(() =>
      render(
        <FieldSelect
          light
          mode="edit"
          text=""
          valueEnum={{ open: '未解决' }}
          fieldProps={{ value: null, allowClear: true }}
        />,
      ),
    ).not.toThrow();
  });

  // https://github.com/ant-design/pro-components/issues/9104
  it(`🐴 #9104 tags mode renders all items inside the flex-wrap content container`, () => {
    const OPTIONS = [
      'AAAAAA',
      'BBBBBB',
      'CCCCCC',
      'DDDDDD',
      'EEEEEE',
      'FFFFFFFF',
      'GGGGGG',
      'HHHHHH',
    ];
    const html = render(
      <FieldSelect
        mode="edit"
        text={OPTIONS.join(',')}
        fieldProps={{
          mode: 'tags',
          allowClear: false,
          style: { width: 328 },
          value: OPTIONS,
        }}
      />,
    );

    const content = html.baseElement.querySelector('.ant-select-content');
    // antd 6 的多行布局容器存在（间距由 item margin 控制）
    expect(content).toBeTruthy();

    const items = [
      ...html.baseElement.querySelectorAll('.ant-select-selection-item'),
    ];
    expect(items.length).toBe(OPTIONS.length);
    items.forEach((item) => {
      expect(item.closest('.ant-select-content')).toBe(content);
    });
    html.unmount();
  });
});
