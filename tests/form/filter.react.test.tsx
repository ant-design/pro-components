import {
  LightFilter,
  ProFormText,
  QueryFilter,
} from '@ant-design/pro-components';
import { _el, _rs } from '@rc-component/resize-observer/es/utils/observerUtil';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import { TreeSelect } from 'antd';
import { afterEach, describe, expect, it } from 'vitest';
import { waitForWaitTime } from '../util';

afterEach(() => {
  cleanup();
});

describe('✔️ LightFilter', () => {
  afterEach(() => {
    cleanup();
  });
  it(' ✔️ clear input values', async () => {
    const html = render(
      <LightFilter>
        <LightFilter.input
          name="name1"
          label="名称"
          fieldProps={{
            role: 'name_input',
          }}
        />
      </LightFilter>,
    );

    await act(async () => {
      (await html.findByText('名称'))?.click();
    });

    await waitFor(() => {
      return html.findByRole('name_input');
    });

    await act(async () => {
      const dom = await html.findByRole('name_input');
      fireEvent.change(dom, {
        target: {
          value: 'qixian',
        },
      });
    });

    await waitFor(() => {
      return html.findAllByText('确 认');
    });

    await act(async () => {
      (await html.findAllByText('确 认')).at(0)?.click();
    });

    // LightFilter 收起后值在 FieldLabel 上展示（含 title），不再依赖可见 input 的 value
    await waitFor(() => {
      expect(html.getByTitle('qixian')).toBeInTheDocument();
    });

    // 点击 FieldLabel 触发 Popover 展开，然后点击清除
    await act(async () => {
      html.baseElement
        .querySelector('.ant-pro-core-field-label')
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    await waitFor(() => html.findAllByText('清除'));

    await act(async () => {
      (await html.findAllByText('清除')).at(0)?.parentElement?.click();
    });

    await act(async () => {
      (await html.findAllByText('确 认')).at(0)?.click();
    });
    await waitFor(() => {
      return html.findAllByText('名称');
    });
    expect(!!(await html.findByText('名称'))).toBeTruthy();
  });
  it(' ✔️ QueryFilter resize', async () => {
    const html = render(
      <QueryFilter>
        <ProFormText name="name1" label="名称" />
      </QueryFilter>,
    );

    await act(async () => {
      (await html.findByText('名称'))?.click();
    });
    await waitForWaitTime(200);

    await waitForWaitTime(200);

    const dom = html.baseElement.querySelector('form')!;

    dom.getBoundingClientRect = () => {
      return {
        x: 0,
        y: 0,
        bottom: 0,
        height: 0,
        left: 0,
        right: 0,
        top: 0,
        width: 200,
        toJSON: () => ({}),
      };
    };

    /** 复制一下方法，方便使用 */
    // 为了mock 好辛苦
    _el.forEach((value) => {
      _el.set(dom!, value);
    });

    act(() => {
      _rs([
        {
          target: dom,
          contentRect: dom.getBoundingClientRect(),
          borderBoxSize: [],
          contentBoxSize: [],
          devicePixelContentBoxSize: [],
        },
      ]);
    });
  });

  it(' ✔️ lightFilter resize', async () => {
    const html = render(
      <LightFilter>
        <LightFilter.treeSelect
          fieldProps={{
            fieldNames: {
              label: 'title',
            },
            treeCheckable: true,
            showCheckedStrategy: TreeSelect.SHOW_PARENT,
            placeholder: 'Please select',
          }}
          request={async () => {
            return [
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
            ];
          }}
          initialValue={['0-0', '0-1']}
          name="area"
          label="名称"
        />
      </LightFilter>,
    );
    expect(html.baseElement.querySelector('.ant-select-open')).toBe(null);

    await act(async () => {
      const dom = await html.baseElement.querySelector<HTMLSpanElement>(
        '.ant-pro-core-field-label-text',
      );
      dom?.click?.();
    });
    await act(async () => {
      const dom = await html.baseElement.querySelector<HTMLSpanElement>(
        '.ant-pro-core-field-label-close',
      );
      dom?.click?.();
    });
    expect(html.baseElement.querySelector('.ant-select-open')).not.toBe(null);
  });

  it(' ✔️ lightFilter ProFormCascader support label', async () => {
    const html = render(
      <LightFilter>
        <LightFilter.cascader
          request={async () => [
            {
              value: 'zhejiang',
              label: '浙江',
              children: [
                {
                  value: 'hangzhou',
                  label: '杭州',
                  children: [
                    {
                      value: 'xihu',
                      label: '西湖',
                    },
                  ],
                },
              ],
            },
            {
              value: 'jiangsu',
              label: 'Jiangsu',
              children: [
                {
                  value: 'nanjing',
                  label: 'Nanjing',
                  children: [
                    {
                      value: 'zhonghuamen',
                      label: 'Zhong Hua Men',
                    },
                  ],
                },
              ],
            },
          ]}
          name="area"
          initialValue={['zhejiang', 'hangzhou', 'xihu']}
          label="名称"
        />
      </LightFilter>,
    );
    expect(html.baseElement.querySelector('.ant-select-open')).toBe(null);

    await act(async () => {
      const dom = await html.baseElement.querySelector<HTMLSpanElement>(
        '.ant-pro-core-field-label-text',
      );
      dom?.click?.();
    });
    await act(async () => {
      const dom = await html.baseElement.querySelector<HTMLSpanElement>(
        '.ant-pro-core-field-label-close',
      );
      dom?.click?.();
    });

    expect(html.baseElement.querySelector('.ant-select-open')).not.toBe(null);
  });
});
