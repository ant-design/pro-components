import type { ProCoreActionType } from '@ant-design/pro-components';
import { ProDescriptions } from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react';
import { Badge, Button, Input } from 'antd';
import React, { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
afterEach(() => {
  cleanup();
});

type Account = { data: { name: string } };

const actEnvironment = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT?: boolean;
};

const deferredAccount = () => {
  let resolve!: (value: Account) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<Account>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('descriptions', () => {
  it('🥩 descriptions render valueEnum when data = 0', async () => {
    const { container } = render(
      <ProDescriptions
        columns={[
          {
            dataIndex: 'status',
            title: '状态',
            valueEnum: {
              0: { text: '关闭', status: 'Default' },
              1: { text: '运行中', status: 'Processing' },
              2: { text: '已上线', status: 'Success' },
              3: { text: '异常', status: 'Error' },
            },
          },
        ]}
        request={async () => ({
          data: {
            status: 0,
          },
        })}
      />,
    );

    await waitFor(() =>
      expect(
        container.querySelector('span.ant-badge-status-text')?.innerHTML,
      ).toBe('关闭'),
    );
  });

  it('🎏 onLoadingChange test', async () => {
    const fn = vi.fn();
    render(
      <ProDescriptions
        size="small"
        onLoadingChange={fn}
        columns={[
          {
            dataIndex: 'money',
            valueType: 'money',
          },
        ]}
        request={async () => {
          return {
            data: [],
          };
        }}
      />,
    );

    await waitFor(() => {
      expect(fn).toHaveBeenCalled();
    });
  });

  it('🎏 loading test', async () => {
    const html = render(
      <ProDescriptions
        columns={[
          {
            title: 'money',
            dataIndex: 'money',
            valueType: 'money',
          },
        ]}
        request={async () => {
          return new Promise<{ data: Record<string, unknown> }>((resolve) => {
            setTimeout(() => {
              resolve({ data: {} });
            }, 5000);
          });
        }}
      />,
    );

    await waitFor(() => {
      expect(!!html.baseElement.querySelector('.ant-skeleton')).toBeTruthy();
    });

    act(() => {
      html.rerender(
        <ProDescriptions
          columns={[
            {
              title: 'money',
              dataIndex: 'money',
              valueType: 'money',
            },
          ]}
          loading={false}
          request={async () => {
            return new Promise<{ data: Record<string, unknown> }>((resolve) => {
              setTimeout(() => {
                resolve({ data: {} });
              }, 5000);
            });
          }}
        />,
      );
    });

    await waitFor(() => {
      // props 指定为 false 后，无论 request 完成与否都不会出现 spin
      expect(!!html.baseElement.querySelector('.ant-skeleton')).toBeFalsy();
    });
  });

  it('🥩 test reload', async () => {
    const fn = vi.fn();

    const actionRef = React.createRef<ProCoreActionType>();
    const Reload = () => {
      return (
        <ProDescriptions
          actionRef={actionRef}
          title="高级定义列表 request"
          request={async () => {
            fn();
            return new Promise<{
              success: boolean;
              data: { id: string; date: string; money: string };
            }>((resolve) => {
              setTimeout(() => {
                resolve({
                  success: true,
                  data: {
                    id: '这是一段文本',
                    date: '20200730',
                    money: '12121',
                  },
                });
              }, 2000);
            });
          }}
          extra={
            <Button
              type="link"
              id="reload"
              onClick={() => {
                actionRef.current?.reload();
              }}
            >
              刷新
            </Button>
          }
          columns={[
            { label: '文本', dataIndex: 'id' },
            { dataIndex: 'date', label: '日期', valueType: 'date' },
            {
              label: 'money',
              dataIndex: 'money',
              valueType: 'money',
              formItemRender: () => <Input />,
            },
          ]}
        />
      );
    };
    const html = render(<Reload />);

    // 等待数据加载完成，而不是直接查找文本
    await waitFor(() => {
      expect(fn).toHaveBeenCalledTimes(1);
    });

    // 等待文本出现，增加超时时间以处理2秒延迟
    await waitFor(
      () => {
        expect(html.getByText('这是一段文本')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    act(() => {
      html.queryByText('刷新')?.click();
    });
    act(() => {
      actionRef.current?.reload();
    });
    act(() => {
      actionRef.current?.reload();
    });

    await waitFor(() => {
      // 因为有 loading 的控制，所有只会触发两次
      expect(fn).toHaveBeenCalledTimes(2);
    });
  });

  it('shows the current record when params change during a request', async () => {
    let resolveFirst!: (value: { data: { name: string } }) => void;
    const first = new Promise<{ data: { name: string } }>((resolve) => {
      resolveFirst = resolve;
    });
    const request = vi.fn(
      async (params: Record<string, unknown> | undefined) =>
        params?.id === 1 ? first : { data: { name: 'Second account' } },
    );
    const renderAccount = (id: number) => (
      <ProDescriptions
        params={{ id }}
        request={request}
        columns={[{ title: 'Account', dataIndex: 'name' }]}
      />
    );
    const view = render(renderAccount(1));
    await waitFor(() => expect(request).toHaveBeenCalledWith({ id: 1 }));
    view.rerender(renderAccount(2));
    expect(await view.findByText('Second account')).toBeInTheDocument();

    await act(async () => resolveFirst({ data: { name: 'First account' } }));
    expect(view.queryByText('First account')).not.toBeInTheDocument();
    expect(view.getByText('Second account')).toBeInTheDocument();
  });

  it('ignores a superseded request that settles before the current one', async () => {
    const first = deferredAccount();
    const second = deferredAccount();
    const request = vi.fn((params?: Record<string, unknown>) =>
      params?.id === 1 ? first.promise : second.promise,
    );
    const onDataSourceChange = vi.fn();
    const onLoadingChange = vi.fn();
    const renderAccount = (id: number) => (
      <ProDescriptions
        params={{ id }}
        request={request}
        columns={[{ title: 'Account', dataIndex: 'name' }]}
        onDataSourceChange={onDataSourceChange}
        onLoadingChange={onLoadingChange}
      />
    );
    const view = render(renderAccount(1));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    view.rerender(renderAccount(2));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

    await act(async () => first.resolve({ data: { name: 'First account' } }));
    // 旧请求先回来：不发布数据、不关 loading
    expect(view.queryByText('First account')).not.toBeInTheDocument();
    expect(onDataSourceChange).not.toHaveBeenCalled();
    expect(onLoadingChange).not.toHaveBeenCalledWith(false);
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeTruthy();

    await act(async () => second.resolve({ data: { name: 'Second account' } }));
    expect(view.getByText('Second account')).toBeInTheDocument();
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeNull();
    expect(onDataSourceChange).toHaveBeenCalledTimes(1);
  });

  it('does not report the failure of a superseded request', async () => {
    const first = deferredAccount();
    const second = deferredAccount();
    const request = vi.fn((params?: Record<string, unknown>) =>
      params?.id === 1 ? first.promise : second.promise,
    );
    const onRequestError = vi.fn();
    const renderAccount = (id: number) => (
      <ProDescriptions
        params={{ id }}
        request={request}
        columns={[{ title: 'Account', dataIndex: 'name' }]}
        onRequestError={onRequestError}
      />
    );
    const view = render(renderAccount(1));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    view.rerender(renderAccount(2));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));

    await act(async () => first.reject(new Error('stale failure')));
    expect(onRequestError).not.toHaveBeenCalled();
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeTruthy();

    await act(async () => second.resolve({ data: { name: 'Second account' } }));
    expect(view.getByText('Second account')).toBeInTheDocument();
    expect(onRequestError).not.toHaveBeenCalled();
  });

  it('clears loading when request is removed during a pending request', async () => {
    const pending = deferredAccount();
    const onDataSourceChange = vi.fn();
    const renderAccount = (withRequest: boolean) => (
      <ProDescriptions
        request={withRequest ? () => pending.promise : undefined}
        dataSource={withRequest ? undefined : { name: 'Local account' }}
        columns={[{ title: 'Account', dataIndex: 'name' }]}
        onDataSourceChange={onDataSourceChange}
      />
    );
    const view = render(renderAccount(true));
    await waitFor(() =>
      expect(view.baseElement.querySelector('.ant-skeleton')).toBeTruthy(),
    );

    view.rerender(renderAccount(false));
    expect(await view.findByText('Local account')).toBeInTheDocument();
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeNull();

    await act(async () => pending.resolve({ data: { name: 'First account' } }));
    expect(view.queryByText('First account')).not.toBeInTheDocument();
    expect(view.getByText('Local account')).toBeInTheDocument();
    expect(onDataSourceChange).not.toHaveBeenCalled();
  });

  it('reloads the committed params while a transition is suspended', async () => {
    const requests: {
      params?: Record<string, unknown>;
      pending: ReturnType<typeof deferredAccount>;
    }[] = [];
    const request = vi.fn((params?: Record<string, unknown>) => {
      const pending = deferredAccount();
      requests.push({ params, pending });
      return pending.promise;
    });
    const actionRef = React.createRef<ProCoreActionType>();
    const renderedIds: number[] = [];
    let startTransition!: () => void;
    const Never = () => {
      throw new Promise(() => {});
    };
    const Harness = () => {
      const [id, setId] = React.useState(1);
      const [suspend, setSuspend] = React.useState(false);
      startTransition = () => {
        React.startTransition(() => {
          setSuspend(true);
          setId(2);
        });
      };
      renderedIds.push(id);
      return (
        <>
          <span>params: {id}</span>
          <ProDescriptions
            actionRef={actionRef}
            params={{ id }}
            request={request}
            columns={[{ title: 'Account', dataIndex: 'name' }]}
          />
          <React.Suspense fallback={null}>
            {suspend ? <Never /> : null}
          </React.Suspense>
        </>
      );
    };
    const view = render(<Harness />);
    await waitFor(() => expect(requests.length).toBe(1));

    // transition 会先用新 params 渲染组件，再因兄弟组件挂起而整体不提交
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      startTransition();
      await waitFor(() => expect(renderedIds).toContain(2));
      expect(view.getByText('params: 1')).toBeInTheDocument();
      act(() => {
        void actionRef.current?.reload();
      });
      // 未提交的 params 不应触发请求，也不应顶掉当前参数的在途请求
      expect(requests.map((item) => item.params)).toEqual([{ id: 1 }]);
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    }

    await act(async () =>
      requests[0].pending.resolve({ data: { name: 'First account' } }),
    );
    expect(view.getByText('First account')).toBeInTheDocument();
  });

  it('notifies loading through the committed callback while a transition is suspended', async () => {
    const pending = deferredAccount();
    const request = vi.fn(() => pending.promise);
    const loadingCalls: { id: number; loading?: boolean }[] = [];
    const renderedIds: number[] = [];
    let startTransition!: () => void;
    const Never = () => {
      throw new Promise(() => {});
    };
    const Harness = () => {
      const [id, setId] = React.useState(1);
      const [suspend, setSuspend] = React.useState(false);
      startTransition = () => {
        React.startTransition(() => {
          setSuspend(true);
          setId(2);
        });
      };
      renderedIds.push(id);
      return (
        <>
          <span>params: {id}</span>
          <ProDescriptions
            params={{ id }}
            request={request}
            columns={[{ title: 'Account', dataIndex: 'name' }]}
            onLoadingChange={(loading) => loadingCalls.push({ id, loading })}
          />
          <React.Suspense fallback={null}>
            {suspend ? <Never /> : null}
          </React.Suspense>
        </>
      );
    };
    const view = render(<Harness />);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));

    actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      startTransition();
      await waitFor(() => expect(renderedIds).toContain(2));
    } finally {
      actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
    }
    expect(view.getByText('params: 1')).toBeInTheDocument();

    await act(async () => pending.resolve({ data: { name: 'First account' } }));
    expect(view.getByText('First account')).toBeInTheDocument();
    // loading 通知只能来自已提交的那次渲染，未提交的 params 不应收到
    expect(loadingCalls).toEqual([
      { id: 1, loading: true },
      { id: 1, loading: false },
    ]);
  });

  it('🥩 test reload by params', async () => {
    const fn = vi.fn();

    const html = render(
      <ProDescriptions
        title="高级定义列表 request"
        request={async () => {
          fn();
          return Promise.resolve({
            success: true,
            data: { id: '这是一段文本', date: '20200730', money: '12121' },
          });
        }}
        extra={
          <Button type="link" id="reload">
            修改
          </Button>
        }
        columns={[
          { label: '文本', dataIndex: 'id' },
          { dataIndex: 'date', label: '日期', valueType: 'date' },
          { label: 'money', dataIndex: 'money', valueType: 'money' },
        ]}
      />,
    );

    // 等待数据加载完成
    await waitFor(() => {
      expect(fn).toHaveBeenCalledTimes(1);
    });

    // 等待文本出现
    await waitFor(() => {
      expect(html.getByText('这是一段文本')).toBeInTheDocument();
    });

    act(() => {
      html.rerender(
        <ProDescriptions
          title="高级定义列表 request"
          request={async () => {
            fn();
            return Promise.resolve({
              success: true,
              data: { id: '这是一段文本', date: '20200730', money: '12121' },
            });
          }}
          extra={
            <Button type="link" id="reload">
              修改
            </Button>
          }
          params={{ name: 'qixian' }}
          columns={[
            { label: '文本', dataIndex: 'id' },
            { dataIndex: 'date', label: '日期', valueType: 'date' },
            { label: 'money', dataIndex: 'money', valueType: 'money' },
          ]}
        />,
      );
    });

    // 等待重新渲染后的文本出现
    await waitFor(() => {
      expect(html.getByText('这是一段文本')).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(fn).toHaveBeenCalledTimes(2);
    });
  });

  it('🥩 test request error', async () => {
    const fn = vi.fn();

    render(
      <ProDescriptions
        title="高级定义列表 request"
        request={async () => {
          throw new Error('load error');
        }}
        onRequestError={fn}
        extra={
          <Button type="link" id="reload">
            修改
          </Button>
        }
        columns={[
          { label: '文本', dataIndex: 'id' },
          { dataIndex: 'date', label: '日期', valueType: 'date' },
          { label: 'money', dataIndex: 'money', valueType: 'money' },
        ]}
      />,
    );

    await waitFor(() => {
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  it('🏊 Progress', async () => {
    const html = render(
      <ProDescriptions
        columns={[
          { label: '进度条1', valueType: 'progress', children: 40 },
          { label: '进度条2', valueType: 'progress', children: -1 },
          { label: '进度条3', valueType: 'progress', children: 100 },
        ]}
      />,
    );
    await waitFor(() => {
      expect(
        html.baseElement.querySelector('.ant-progress-indicator')?.textContent,
      ).toEqual('40%');
    });

    await waitFor(() => {
      expect(
        !!html.baseElement
          .querySelectorAll('.ant-progress-indicator')?.[1]
          ?.querySelector('.anticon-close-circle'),
      ).toBeTruthy();
      expect(
        !!html.baseElement
          .querySelectorAll('.ant-progress-indicator')?.[2]
          ?.querySelector('.anticon-check-circle'),
      ).toBeTruthy();
    });
  });

  it('🏊 ProDescriptions support order', async () => {
    const html = render(
      <ProDescriptions
        dataSource={{
          title: 'test',
        }}
        columns={[
          {
            title: '标题',
            dataIndex: 'title',
            valueType: 'text',
            order: 100,
          },
          { order: 9, label: '进度条1', valueType: 'progress', children: 40 },
          { label: '进度条2', valueType: 'progress', children: -1 },
          { order: 8, label: '进度条3', valueType: 'progress', children: 100 },
        ]}
      />,
    );
    // 验证 order 排序：order 大的排前面（标题 order=100 最大，应在第一位）
    // 没有 order 的应排到最后（进度条2）
    const labels = html.baseElement.querySelectorAll(
      '.ant-descriptions-item-label',
    );
    expect(labels.length).toBe(4);
    expect(labels[0].textContent).toBe('标题');
    expect(labels[1].textContent).toBe('进度条1');
    expect(labels[2].textContent).toBe('进度条3');
    expect(labels[3].textContent).toBe('进度条2');
  });

  it('📝 typography support and copy', async () => {
    const wrapper = render(
      <ProDescriptions
        title="dataSource and columns"
        dataSource={{
          id: '这是一段文本columns',
          date: '20200809',
          money: '1212100',
          state: 'all',
          state2: 'open',
        }}
        columns={[
          {
            title: '文本',
            key: 'text',
            dataIndex: 'id',
            ellipsis: true,
            copyable: true,
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(
        wrapper.baseElement.querySelector(
          'span.ant-descriptions-item-content button.ant-typography-copy',
        ),
      ).toBeTruthy();
    });

    wrapper.rerender(
      <ProDescriptions
        title="dataSource and columns"
        dataSource={{
          id: '这是一段文本columns',
          date: '20200809',
          money: '1212100',
          state: 'all',
          state2: 'open',
        }}
        columns={[
          {
            title: '文本',
            key: 'text',
            dataIndex: 'id',
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(
        wrapper.baseElement.querySelectorAll(
          '.ant-descriptions-item-content .ant-typography-copy',
        ).length,
      ).toBe(0);
    });

    wrapper.unmount();
  });

  it('🐛 #9141 formats ISO timestamps with microseconds and ellipsis', async () => {
    const wrapper = render(
      <ProDescriptions
        dataSource={{ sentAt: '2025-06-24T21:45:50.642678+08:00' }}
        columns={[
          {
            title: 'Sent at',
            dataIndex: 'sentAt',
            valueType: 'dateTime',
            ellipsis: true,
          },
        ]}
      />,
    );

    const content = wrapper.container.querySelector(
      '.ant-descriptions-item-content',
    );
    await waitFor(() => {
      expect(content).toHaveTextContent(/2025-06-\d{2} \d{2}:45:50/);
      expect(content).not.toHaveTextContent('Invalid Date');
    });
  });

  it('🐛 styles 属性应透传给 Descriptions 且保留内置默认 minWidth', async () => {
    const html = render(
      <ProDescriptions
        title="标题"
        dataSource={{ id: 'text' }}
        columns={[{ title: '文本', dataIndex: 'id' }]}
        styles={{
          title: { color: '#ff4d4f' },
          content: { color: '#1677ff' },
        }}
      />,
    );

    const titleEl = html.container.querySelector<HTMLElement>(
      '.ant-descriptions-title',
    );
    const contentEl = html.container.querySelector<HTMLElement>(
      '.ant-descriptions-item-content',
    );

    expect(titleEl).toBeTruthy();
    // happy-dom 不做颜色标准化，保留原始十六进制值
    expect(titleEl?.style.color).toBe('#ff4d4f');
    expect(contentEl?.style.color).toBe('#1677ff');
    // 内置的 content minWidth: 0 默认值不应被用户的 styles 覆盖丢失
    expect(contentEl?.style.minWidth).toBe('0');
  });

  it('🐛 copyable 复制 renderText 返回 JSX 时应使用原始值而非 [object Object]', async () => {
    const RAW_VALUE = '13800138000';
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    const originalClipboard = navigator.clipboard;

    try {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: writeTextMock },
        writable: true,
        configurable: true,
      });

      const wrapper = render(
        <ProDescriptions
          dataSource={{
            phone: RAW_VALUE,
            phoneVerified: true,
          }}
          columns={[
            {
              title: '手机号',
              dataIndex: 'phone',
              copyable: true,
              renderText: (text, row) =>
                text ? (
                  <span>
                    {row.phoneVerified ? (
                      <Badge status="success" />
                    ) : (
                      <Badge status="error" />
                    )}
                    &nbsp;
                    {text as React.ReactNode}
                  </span>
                ) : (
                  text
                ),
            },
          ]}
        />,
      );

      const copyBtn = await waitFor(() =>
        within(wrapper.baseElement).getByRole('button', { name: '复制' }),
      );

      fireEvent.click(copyBtn);

      await waitFor(() => {
        expect(writeTextMock).toHaveBeenCalledWith(RAW_VALUE);
        expect(writeTextMock).not.toHaveBeenCalledWith('[object Object]');
      });
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        value: originalClipboard,
        writable: true,
        configurable: true,
      });
    }
  });
});
