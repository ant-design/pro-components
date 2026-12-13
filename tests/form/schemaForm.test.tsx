import type {
  ProFormColumnsType,
  ProFormLayoutType,
} from '@ant-design/pro-components';
import { BetaSchemaForm, ProProvider } from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { FormInstance } from 'antd';
import { Input } from 'antd';
import dayjs from 'dayjs';
import React, { act, createRef, useContext, useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const columns: ProFormColumnsType[] = [
  {
    title: '序号',
    dataIndex: 'index',
    valueType: 'indexBorder',
  },
  {
    title: '标题',
    dataIndex: 'title',
    width: 200,
  },
  {
    title: (_, type) => (type === 'table' ? '状态' : '列表状态'),
    dataIndex: 'state',
    initialValue: 'all',
    valueType: 'select',
    valueEnum: {
      all: { text: '全部', status: 'Default' },
      open: {
        text: '未解决',
        status: 'Error',
      },
      closed: {
        text: '已解决',
        status: 'Success',
      },
    },
  },
  {
    title: '排序方式',
    key: 'direction',
    dataIndex: 'direction',
    valueType: 'select',
    valueEnum: {
      asc: '正序',
      desc: '倒序',
    },
  },
  {
    title: '创建时间',
    key: 'since',
    dataIndex: 'created_at',
    valueType: 'dateTime',
  },
  {
    title: 'option',
    valueType: 'option',
    dataIndex: 'id',
  },
];

afterEach(async () => {
  cleanup();
  // Select / DatePicker 等在 unmount 后仍挂有 useDelayState 延迟定时器（~100ms），
  // 等它执行完再结束用例，避免定时器在测试环境销毁后触发 setState 报 "window is not defined"
  await new Promise((resolve) => setTimeout(resolve, 200));
});

describe('SchemaForm', () => {
  it('uses formWidth instead of the shared table width (#9061)', () => {
    const { container } = render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 80,
            formWidth: 328,
          },
        ]}
      />,
    );

    expect(container.querySelector('.ant-input-affix-wrapper')).toHaveStyle({
      width: '328px',
    });
  });

  it('formats date values inside a schema formList (#9663)', async () => {
    const onFinish = vi.fn();
    const wrapper = render(
      <BetaSchemaForm
        initialValues={{
          detailList: [{ deliveryDate: dayjs('2026-07-14') }],
        }}
        onFinish={async (values) => onFinish(values)}
        columns={[
          {
            title: '产品信息',
            valueType: 'formList',
            dataIndex: 'detailList',
            columns: [
              {
                title: '交货日期',
                dataIndex: 'deliveryDate',
                valueType: 'date',
                fieldProps: { format: 'YYYY-MM-DD' },
              },
            ],
          },
        ]}
      />,
    );

    fireEvent.click(await wrapper.findByText('提 交'));

    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith({
        detailList: [{ deliveryDate: '2026-07-14' }],
      });
    });
  });

  it('😊 SchemaForm support columns', async () => {
    const { container } = render(<BetaSchemaForm columns={columns} />);

    // 应渲染 ProForm 容器
    expect(container.querySelector('form.ant-form')).toBeTruthy();
    // columns 中的字段应被渲染为对应的 form item
    // 包括：select(state) + dateTime(since) 等多个字段
    const formItems = container.querySelectorAll('.ant-form-item');
    expect(formItems.length).toBeGreaterThan(0);
    // 应渲染 select 类型字段（来自 valueType: 'select' 的 columns）
    expect(container.querySelector('.ant-select')).toBeTruthy();
    // 应渲染日期时间选择器（来自 valueType: 'dateTime'）
    expect(container.querySelector('.ant-picker')).toBeTruthy();
  });

  it('😊 SchemaForm support dependencies', async () => {
    const requestFn = vi.fn();
    const fieldPropsFn = vi.fn();
    const formItemPropsFn = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            initialValue: 'name',
            formItemProps: formItemPropsFn,
            fieldProps: {
              id: 'title',
            },
          },
          {
            title: '选择器',
            dataIndex: 'state',
            valueType: 'select',
            dependencies: ['title'],
            fieldProps: fieldPropsFn,
            request: async ({ title }) => {
              requestFn(title);
              return [
                {
                  label: title,
                  value: 'title',
                },
              ];
            },
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(requestFn).toHaveBeenCalledWith('name');
    });

    fireEvent.change(container.querySelector('input#title')!, {
      target: {
        value: 'qixian',
      },
    });

    await waitFor(() => {
      expect(requestFn).toHaveBeenCalledWith('qixian');
      expect(formItemPropsFn).toHaveBeenCalledTimes(3);
      expect(fieldPropsFn).toHaveBeenCalledTimes(3);
    });
  });

  it('🐛 #9569 SchemaForm exposes changed values through onValuesChange', async () => {
    const fieldPropsFn = vi.fn();
    const formItemPropsFn = vi.fn();
    const formItemRenderFn = vi.fn();
    const onValuesChangeFn = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            initialValue: 'name',
            fieldProps: {
              id: 'title',
            },
            formItemRender: (schema, { defaultRender }) => {
              formItemRenderFn();
              return defaultRender(schema);
            },
          },
          {
            title: '选择器',
            dataIndex: 'state',
            valueType: 'select',
            fieldProps: fieldPropsFn,
            formItemProps: formItemPropsFn,
            valueEnum: {},
          },
        ]}
        onValuesChange={onValuesChangeFn}
      />,
    );

    await waitFor(() => {
      expect(fieldPropsFn).toHaveBeenCalledTimes(2);
      expect(formItemPropsFn).toHaveBeenCalledTimes(2);
      expect(formItemRenderFn).toHaveBeenCalledTimes(5);
    });

    fireEvent.change(container.querySelector('input#title')!, {
      target: {
        value: 'qixian',
      },
    });

    await waitFor(() => {
      expect(onValuesChangeFn).toHaveBeenCalledWith(
        { title: 'qixian' },
        expect.objectContaining({ title: 'qixian' }),
      );
    });
  });

  it('😊 SchemaForm support shouldUpdate as function', async () => {
    const fieldPropsFn = vi.fn();
    const formItemPropsFn = vi.fn();
    const formItemRenderFn = vi.fn();
    const shouldUpdateFn = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        shouldUpdate={(
          value: { subtitle?: string },
          oldValue?: { subtitle?: string },
        ) => {
          shouldUpdateFn(
            value.subtitle === 'rerender' &&
              value.subtitle !== oldValue?.subtitle,
          );
          if (
            value.subtitle === 'rerender' &&
            value.subtitle !== oldValue?.subtitle
          ) {
            return true;
          } else {
            return false;
          }
        }}
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            initialValue: 'name',
            fieldProps: {
              id: 'title',
            },
            formItemRender: (schema, { defaultRender }) => {
              formItemRenderFn();
              return defaultRender(schema);
            },
          },
          {
            title: '副标题',
            dataIndex: 'subtitle',
            fieldProps: () => {
              fieldPropsFn();
              return {
                id: 'subtitle',
              };
            },
            formItemProps: formItemPropsFn,
            dependencies: ['title'],
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(shouldUpdateFn).not.toHaveBeenCalled();
      expect(fieldPropsFn).toHaveBeenCalledTimes(2);
      expect(formItemPropsFn).toHaveBeenCalledTimes(2);
      expect(formItemRenderFn).toHaveBeenCalledTimes(5);
    });

    fireEvent.change(container.querySelector('input#title')!, {
      target: {
        value: 'not rerender',
      },
    });
    // Although shouldUpdate returns false, but using dependencies will still update
    await waitFor(() => {
      expect(formItemRenderFn).toHaveBeenCalledTimes(6);
      expect(formItemPropsFn).toHaveBeenCalledTimes(3);
      expect(fieldPropsFn).toHaveBeenCalledTimes(3);
      expect(shouldUpdateFn).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(container.querySelector('input#subtitle')!, {
      target: {
        value: 'rerender',
      },
    });

    await waitFor(() => {
      expect(shouldUpdateFn).toHaveBeenCalledTimes(2);
      expect(shouldUpdateFn).toHaveBeenCalledWith(true);
    });
  });

  it('updates field props when a custom shouldUpdate predicate matches', async () => {
    const { container } = render(
      <BetaSchemaForm<{ mode?: string; status?: string }>
        shouldUpdate={(values, previous) => values.mode !== previous?.mode}
        columns={[
          {
            title: 'Mode',
            dataIndex: 'mode',
            fieldProps: { id: 'mode' },
          },
          {
            title: 'Status',
            dataIndex: 'status',
            fieldProps: (form) => ({
              id: 'status',
              disabled: form.getFieldValue('mode') === 'locked',
            }),
          },
        ]}
      />,
    );

    const mode = container.querySelector('input#mode')!;
    const status = container.querySelector('input#status')!;

    expect(status).not.toBeDisabled();
    fireEvent.change(mode, { target: { value: 'locked' } });
    await waitFor(() => expect(status).toBeDisabled());
    fireEvent.change(mode, { target: { value: 'editable' } });
    await waitFor(() => expect(status).not.toBeDisabled());
  });

  it('😊 SchemaForm columns do not interfere with each other', async () => {
    const fieldPropsFn = vi.fn();
    const formItemPropsFn = vi.fn();
    const formItemRenderFn = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        shouldUpdate={false}
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            initialValue: 'name',
            fieldProps: {
              id: 'title',
            },
            formItemRender: (schema, { defaultRender }) => {
              formItemRenderFn();
              return defaultRender(schema);
            },
          },
          {
            title: '选择器',
            dataIndex: 'state',
            valueType: 'select',
            fieldProps: fieldPropsFn,
            valueEnum: {},
            formItemProps: formItemPropsFn,
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(fieldPropsFn).toHaveBeenCalledTimes(2);
      expect(formItemPropsFn).toHaveBeenCalledTimes(2);
      expect(formItemRenderFn).toHaveBeenCalledTimes(5);
    });

    fireEvent.change(container.querySelector('input#title')!, {
      target: {
        value: 'qixian',
      },
    });

    await waitFor(() => {
      expect(formItemRenderFn).toHaveBeenCalledTimes(6);
      expect(formItemPropsFn).toHaveBeenCalledTimes(2);
      expect(fieldPropsFn).toHaveBeenCalledTimes(2);
    });
  });

  it('🐲 SchemaForm support StepsForm', async () => {
    const { container, unmount } = render(
      <BetaSchemaForm
        layoutType="StepsForm"
        steps={[
          {
            title: '表单1',
          },
          {
            title: '表单2',
          },
          {
            title: '表单3',
          },
        ]}
        columns={[
          [
            {
              title: '邮件',
              dataIndex: 'email',
            },
          ],
          [
            {
              title: '姓名',
              dataIndex: 'name',
            },
          ],
          [
            {
              title: '地址',
              dataIndex: 'addr',
            },
          ],
        ]}
      />,
    );

    expect(container.querySelectorAll('.ant-steps-item-icon')).toHaveLength(3);
    expect(
      container.querySelectorAll('div.ant-steps-item-title')[0],
    ).toHaveTextContent('表单1');
    expect(
      container.querySelectorAll('div.ant-steps-item-title')[1],
    ).toHaveTextContent('表单2');
    expect(
      container.querySelectorAll('div.ant-steps-item-title')[2],
    ).toHaveTextContent('表单3');
    unmount();
  });

  it('😊 SchemaForm support table columns', async () => {
    const { container } = render(<BetaSchemaForm columns={columns} />);
    expect(container.querySelectorAll('div.ant-form-item')).toHaveLength(4);
  });

  it('😊 SchemaForm support render', async () => {
    render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            readonly: true,
            width: 200,
            render: () => {
              return <Input data-testid="test" />;
            },
          },
        ]}
      />,
    );

    expect(screen.findByTestId('test')).toBeTruthy();
  });

  it('😊 SchemaForm support render', async () => {
    render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            formItemRender: () => {
              return <Input data-testid="test" />;
            },
          },
        ]}
      />,
    );
    expect(screen.findByTestId('test')).toBeTruthy();
  });

  it('😊 SchemaForm forwards custom trigger and getValueProps to formItemRender', async () => {
    const formRef = createRef<FormInstance>();
    const wrapper = render(
      <BetaSchemaForm
        formRef={formRef}
        initialValues={{ asset: 'initial' }}
        columns={[
          {
            title: '附件',
            dataIndex: 'asset',
            formItemProps: {
              trigger: 'onUploaded',
              getValueProps: (value) => ({ customValue: value }),
            },
            formItemRender: (_, config) => (
              <button
                type="button"
                data-testid="custom-upload"
                data-value={config.customValue}
                data-trigger={typeof config.onUploaded}
                onClick={() => config.onUploaded?.('next')}
              >
                upload
              </button>
            ),
          },
        ]}
      />,
    );

    const upload = wrapper.getByTestId('custom-upload');
    expect(upload).toHaveAttribute('data-value', 'initial');
    expect(upload).toHaveAttribute('data-trigger', 'function');

    act(() => upload.click());

    await waitFor(() => {
      expect(formRef.current?.getFieldValue('asset')).toBe('next');
    });
  });

  it('😊 support SchemaForm formItemRender return false', async () => {
    const formRef = createRef<FormInstance>();
    const { container } = render(
      <BetaSchemaForm
        formRef={formRef}
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            dependencies: ['title2'],
            formItemRender: (_, __, form) => {
              if (form.getFieldValue('title2') === 'show') {
                return <Input />;
              }
              return false;
            },
          },
          {
            title: '标题',
            dataIndex: 'title2',
            width: 200,
            formItemRender: () => {
              return <Input id="test-input" />;
            },
          },
        ]}
      />,
    );

    expect(container.querySelectorAll('div.ant-form-item')).toHaveLength(1);

    fireEvent.change(container.querySelector('input#test-input')!, {
      target: {
        value: 'show',
      },
    });

    expect(container.querySelectorAll('div.ant-form-item')).toHaveLength(2);
  });

  it('😊 SchemaForm support render', async () => {
    const { container } = render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            formItemRender: (_, { defaultRender }) => {
              return defaultRender(_);
            },
          },
        ]}
      />,
    );

    expect(container.querySelector('input')).toBeTruthy();
  });

  it('🐛 #9239 defaultRender preserves multiple Select fieldProps', () => {
    const { container } = render(
      <BetaSchemaForm
        columns={[
          {
            title: '多选',
            dataIndex: 'tags',
            valueType: 'select',
            valueEnum: {
              first: 'First',
              second: 'Second',
            },
            fieldProps: {
              mode: 'multiple',
              placeholder: 'Select tags',
            },
            formItemRender: (schema, { defaultRender }) =>
              defaultRender(schema),
          },
        ]}
      />,
    );

    expect(container.querySelector('.ant-select-multiple')).toBeTruthy();
    expect(container.querySelector('input[id$="_tags"]')).toBeTruthy();
  });

  it('😊 SchemaForm support hidenInForm', async () => {
    const { container } = render(
      <BetaSchemaForm
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            width: 200,
            formItemRender: () => {
              return <Input data-testid="title" />;
            },
          },
          {
            title: '类型',
            dataIndex: 'category',
            width: 200,
            hideInForm: true,
            formItemRender: () => {
              return <Input id="category" />;
            },
          },
        ]}
      />,
    );

    expect(screen.findByTestId('title')).toBeTruthy();
    expect(!!container.querySelector('[id$="_category"]')).toBeFalsy();
  });

  it('😊 SchemaForm support ProFormDependency', async () => {
    const onFinish = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        onFinish={onFinish}
        initialValues={{
          name: '蚂蚁设计有限公司',
          name2: '蚂蚁设计集团',
          useMode: 'chapter',
        }}
        columns={[
          {
            dataIndex: 'name',
            title: '签约客户名称',
            tooltip: '最长为 24 位',
            fieldProps: {
              placeholder: '请输入名称',
            },
            width: 'md',
          },
          {
            dataIndex: ['name2', 'text'],
            title: '签约客户名称',
            tooltip: '最长为 24 位',
            fieldProps: {
              placeholder: '请输入名称',
            },
            width: 'md',
          },
          {
            valueType: 'dependency',
            name: ['name', ['name2', 'text']],
            columns: (values) => [
              {
                valueType: 'select',
                width: 'md',
                valueEnum: {
                  chapter: {
                    text: '盖章后生效',
                  },
                },
                title: () => {
                  return (
                    <span id="label_text">{`与《${values?.name || ''}》 与 《${
                      values?.name2?.text || ''
                    }》合同约定生效方式`}</span>
                  );
                },
              },
            ],
          },
        ]}
      />,
    );

    fireEvent.change(container.querySelector('input[id$="_name"]')!, {
      target: {
        value: 'test',
      },
    });

    fireEvent.change(container.querySelector('input[id$="_name2_text"]')!, {
      target: {
        value: 'test2',
      },
    });

    expect(container.querySelector('span#label_text')).toHaveTextContent(
      '与《test》 与 《test2》合同约定生效方式',
    );
  });

  it('😊 SchemaForm support validate formList empty', async () => {
    type DataItem = {
      name: string;
      state: string;
    };

    const curColumns: ProFormColumnsType<DataItem>[] = [
      {
        title: '测试',
        dataIndex: 'list',
        valueType: 'formList',
        formItemProps: {
          rules: [{ required: true, message: '请填写列表' }],
        },
        columns: [
          {
            dataIndex: 'isSettlement',
            valueType: 'switch',
            formItemProps: {
              rules: [{ required: true, message: '请填写1' }],
            },
          },
        ],
      },
    ];
    const onFinish = vi.fn();
    const wrapper = render(
      <BetaSchemaForm
        shouldUpdate={false}
        layoutType="Form"
        onFinish={onFinish}
        columns={curColumns}
      />,
    );

    await wrapper.findAllByText('测试');

    await act(async () => {
      fireEvent.click(await wrapper.findByText('提 交'));
    });

    await waitFor(() => {
      expect(onFinish).not.toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(wrapper.getAllByText('请填写列表').length).toBe(1);
    });
    await act(async () => {
      fireEvent.click(await wrapper.findByText('添加一行数据'));
    });

    await act(() => {
      return;
    });

    await act(async () => {
      fireEvent.click(await wrapper.findByText('提 交'));
    });

    await act(() => {
      return;
    });

    await waitFor(() => {
      expect(
        wrapper.baseElement.querySelector('.ant-form-item-explain-error')
          ?.innerHTML,
      ).toBe('请填写1');
    });

    await act(async () => {
      fireEvent.click(wrapper.baseElement.querySelector('.action-remove')!);
    });

    await waitFor(() => {
      expect(wrapper.getAllByText('请填写列表').length).toBe(1);
    });
  });

  // need jsdom
  ['ModalForm', 'DrawerForm'].forEach((layoutType) => {
    it(`😊 ${layoutType} support destroyOnHidden rerender`, async () => {
      const formColumns = [
        {
          dataIndex: 'name',
          title: '签约客户名称',
          tooltip: '最长为 24 位',
          fieldProps: {
            placeholder: '请输入名称',
          },
          width: 'md',
        },
      ];
      const wrapper = render(
        <BetaSchemaForm
          trigger={<button>打开</button>}
          layoutType={layoutType as 'DrawerForm'}
          columns={formColumns}
          {...(layoutType === 'ModalForm'
            ? {
                modalProps: { destroyOnHidden: true },
              }
            : {
                drawerProps: { destroyOnHidden: true },
              })}
        />,
      );

      // 刚开始的不存在
      await waitFor(() => {
        expect(wrapper.queryByText('签约客户名称')).toBeNull();
      });

      await Array.from(wrapper.container.querySelectorAll('button'))
        .find((btn) => btn.textContent?.includes('打开'))
        ?.closest('button');

      await act(async () => {
        const button = Array.from(
          wrapper.container.querySelectorAll('button'),
        ).find((btn) => btn.textContent?.includes('打开'));
        if (button) {
          fireEvent.click(button);
        }
      });

      // 打开就存在了
      await Array.from(wrapper.container.querySelectorAll('label')).find(
        (label) => label.textContent?.includes('签约客户名称'),
      );

      await act(async () => {
        fireEvent.click(await wrapper.findByText('取 消'));
      });

      // 关闭不存在了
      await waitFor(
        () => {
          expect(wrapper.container.querySelector('.ant-modal-root')).toBeNull();
        },
        { timeout: 3000 },
      );

      await act(async () => {
        const button = Array.from(
          wrapper.container.querySelectorAll('button'),
        ).find((btn) => btn.textContent?.includes('打开'));
        if (button) {
          fireEvent.click(button);
        }
      });

      // 打开就又存在了
      await Array.from(wrapper.container.querySelectorAll('label')).find(
        (label) => label.textContent?.includes('签约客户名称'),
      );
    });
  });

  [
    'Form',
    'ModalForm',
    'DrawerForm',
    'StepsForm',
    'StepForm',
    'LightFilter',
    'QueryFilter',
  ].forEach((layoutType) => {
    it(`😊 When SchemaForm's layoutType property is ${layoutType}, make sure it is valid to get the form instance through formRef`, async () => {
      const formColumns = [
        [
          {
            dataIndex: 'name',
            title: '签约客户名称',
            tooltip: '最长为 24 位',
            fieldProps: {
              placeholder: '请输入名称',
            },
            width: 'md',
          },
        ],
        [
          {
            dataIndex: 'next',
            title: '第二步',
            tooltip: '最长为 24 位',
            fieldProps: {
              placeholder: '请输入名称',
            },
            width: 'md',
          },
        ],
      ];
      const formRef = React.createRef<FormInstance>();
      const wrapper = render(
        <BetaSchemaForm
          open={true}
          formRef={formRef}

          {...({
            layoutType: layoutType as ProFormLayoutType,
            columns:
              layoutType === 'StepsForm' ? formColumns : formColumns.flat(),
          } as React.ComponentProps<
            typeof BetaSchemaForm<Record<string, unknown>>
          >)}
          steps={[
            {
              title: '一步',
            },
            {
              title: '两步',
            },
          ]}
        />,
      );

      await Array.from(wrapper.container.querySelectorAll('label')).find(
        (label) => label.textContent?.includes('签约客户名称'),
      );

      expect(formRef.current).toBeTruthy();

      const value = {
        name: 'Ant Design',
      };

      act(() => {
        formRef.current!.setFieldsValue(value);
      });
      waitFor(() => {
        expect(formRef.current!.getFieldsValue(true)).toMatchObject(value);
      });
      if (layoutType === 'StepsForm') {
        const button = await wrapper.findByText('下一步');

        act(() => {
          button?.click();
        });

        const stepsValue = {
          next: 'Step 2',
        };

        act(() => {
          formRef.current!.setFieldsValue(stepsValue);
        });

        waitFor(() => {
          expect(formRef.current!.getFieldsValue(true)).toMatchObject(
            stepsValue,
          );
        });
      }
    });
  });

  it('test custom component should not rerender when other field change', async () => {
    const fibonacci = vi.fn();

    const ExpensiveCustomComp = React.memo<{
      value: unknown;
      onChange: (value: unknown) => void;
    }>((props) => {
      fibonacci();

      useEffect(() => {
        console.log('CustomComp props.change changed');
      }, [props.onChange]);

      useEffect(() => {
        console.log('CustomComp props.value changed');
      }, [props.value]);

      return <div>我是自定义组件</div>;
    });

    const formColumns: ProFormColumnsType<unknown, 'test'>[] = [
      {
        title: '测试输入框',
        dataIndex: 'name',
        valueType: 'text',
        fieldProps: {
          maxLength: 100,
          showCount: true,
        },
      },
      /**
       * 构造20个耗时组件测试一下 不要在`columns`中使用
       *     1、formItemRender
       *     2、fieldProps（typeof fieldProps === 'function'时）
       *     3、formItemProps（typeof formItemProps === 'function'时） 以上三种用法会导致每个onValuesChange都去重复构建DomList。 目前只能先这样workaround了
       */
      ...Array(1)
        .fill('custom')
        .map<ProFormColumnsType<unknown, 'test'>>((k, i) => {
          return {
            title: `自定义组件${i}`,
            dataIndex: `${k}_${i}`,
            valueType: 'test',
          } as ProFormColumnsType<unknown, 'test'>;
        }),
    ];

    const App = () => {
      const values = useContext(ProProvider);
      return (
        <ProProvider.Provider
          value={{
            ...values,
            valueTypeMap: {
              test: {
                formItemRender: (text, props) => {
                  return (
                    <ExpensiveCustomComp
                      {...(props?.fieldProps as React.ComponentProps<
                        typeof ExpensiveCustomComp
                      >)}
                    />
                  );
                },
              },
            },
          }}
        >
          <BetaSchemaForm<unknown, 'test'>
            columns={formColumns}
            title="自定义 valueType"
          />
        </ProProvider.Provider>
      );
    };

    const wrapper = render(<App />);

    // 等待组件渲染完成
    await waitFor(() => {
      expect(fibonacci).toHaveBeenCalledTimes(1);
    });

    fireEvent.change(wrapper.baseElement.querySelector('input[id$="_name"]')!, {
      target: {
        value: 'test2',
      },
    });

    // 等待状态更新完成
    await waitFor(() => {
      expect(fibonacci).toHaveBeenCalledTimes(1);
    });
  });
});
