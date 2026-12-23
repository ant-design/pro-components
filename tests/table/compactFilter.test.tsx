import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import dayjs from 'dayjs';
import { describe, expect, it, vi } from 'vitest';
import type { ProColumns } from '../../src';
import { ProTable } from '../../src';

describe('ProTable search filterType=compact', () => {
  it('🪕 renders CompactFilter in toolbar and queries manually', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      {
        title: '名称',
        dataIndex: 'name',
        fieldProps: { placeholder: '请输入名称' },
      },
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理', closed: '已完成' },
      },
    ];

    const { container } = render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        rowKey="name"
      />,
    );

    // 断言实际渲染 CompactFilter（而非静默降级 QueryFilter），且平铺进工具栏
    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-compact-filter'),
      ).toBeTruthy();
    });
    expect(
      container.querySelector('.ant-pro-table-search-compact-filter'),
    ).toBeTruthy();
    expect(container.querySelector('.ant-pro-query-filter')).toBeFalsy();

    // 首屏自动查询一次
    await waitFor(() => expect(request).toHaveBeenCalled());
    const initialCalls = request.mock.calls.length;

    // 添加名称条件并编辑：手动提交，不应触发 request
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const input = container.querySelector(
      '.ant-pro-form-compact-filter-tag-input',
    )!;
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    // 等请求防抖（默认 20ms）完全过去再断言编辑未触发查询，
    // 避免防抖窗口内断言掩盖误触发
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(request.mock.calls.length).toBe(initialCalls);

    // 点击右侧搜索按钮（antd Input.Search 自带 enterButton）才触发 request，且带上条件
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(request.mock.calls.length).toBeGreaterThan(initialCalls);
    });
    const lastParams = request.mock.calls.at(-1)?.[0];
    expect(lastParams).toEqual(expect.objectContaining({ name: 'hello' }));
  });

  it('🪕 search config passes defaultActiveFields through', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      { title: '名称', dataIndex: 'name' },
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理', closed: '已完成' },
      },
    ];

    render(
      <ProTable
        columns={columns}
        request={request}
        search={{
          filterType: 'compact',
          defaultActiveFields: ['status'],
        }}
        rowKey="name"
      />,
    );

    expect(await screen.findByTestId('compact-filter-tag-status')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
  });

  it('🪕 clear button clears all conditions and re-queries with empty params', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      { title: '名称', dataIndex: 'name' },
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理', closed: '已完成' },
      },
    ];

    render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        form={{ initialValues: { status: 'open' } }}
        rowKey="name"
      />,
    );

    // 初始 status 标签在，首屏查询带上初始条件
    expect(await screen.findByTestId('compact-filter-tag-status')).toBeTruthy();
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(request.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({ status: 'open' }),
    );
    const callsBeforeClear = request.mock.calls.length;

    // 点清除：所有条件（含初始）清空，并立即以空条件重新查询
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-status')).toBeFalsy();
      expect(request.mock.calls.length).toBeGreaterThan(callsBeforeClear);
    });
    expect(request.mock.calls.at(-1)?.[0].status).toBeUndefined();
  });

  it('🪕 required rules do not block query by default (ignoreRules)', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const formRef: {
      current: import('../../src').ProFormInstance | undefined;
    } = { current: undefined };
    const columns: ProColumns[] = [
      {
        title: '名称',
        dataIndex: 'name',
        formItemProps: {
          rules: [{ required: true, message: '请输入名称' }],
        },
      },
    ];

    render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        formRef={formRef}
        rowKey="name"
      />,
    );

    await waitFor(() => expect(request).toHaveBeenCalled());
    await waitFor(() => expect(formRef.current).toBeTruthy());
    const result = await formRef.current!.validateFields().then(
      () => 'passed',
      () => 'rejected',
    );
    expect(result).toBe('passed');
  });

  it('🪕 filterType dynamic switch query -> compact -> light', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      { title: '名称', dataIndex: 'name' },
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理' },
      },
    ];
    const { container, rerender } = render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'query' }}
        rowKey="name"
      />,
    );
    await waitFor(() =>
      expect(container.querySelector('.ant-pro-query-filter')).toBeTruthy(),
    );
    rerender(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        rowKey="name"
      />,
    );
    await waitFor(() =>
      expect(
        container.querySelector('.ant-pro-form-compact-filter'),
      ).toBeTruthy(),
    );
    expect(container.querySelector('.ant-pro-query-filter')).toBeFalsy();
    rerender(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'light' }}
        rowKey="name"
      />,
    );
    await waitFor(() =>
      expect(
        container.querySelector('.ant-pro-form-light-filter'),
      ).toBeTruthy(),
    );
    expect(container.querySelector('.ant-pro-form-compact-filter')).toBeFalsy();
  });

  it('🪕 cardBordered search does not wrap compact filter in card; search:false column absent', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      { title: '名称', dataIndex: 'name' },
      { title: '隐藏列', dataIndex: 'secret', search: false },
    ];
    const { container } = render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        cardBordered={{ search: true }}
        rowKey="name"
      />,
    );
    await waitFor(() =>
      expect(
        container.querySelector('.ant-pro-table-search-compact-filter'),
      ).toBeTruthy(),
    );
    const wrapper = container.querySelector(
      '.ant-pro-table-search-compact-filter',
    )!;
    expect(wrapper.className).not.toContain('ant-pro-card-border');
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    expect(await screen.findByTestId('compact-filter-add-name')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-add-secret')).toBeFalsy();
  });

  it('🪕 search config passthrough and query-only props omitted without unknown prop warnings', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const columns: ProColumns[] = [{ title: '名称', dataIndex: 'name' }];
    const { container } = render(
      <ProTable
        columns={columns}
        request={request}
        search={
          {
            filterType: 'compact',
            placeholder: '添加筛选…',
            overflow: 'wrap',
            searchText: '执行查询',
            // QueryFilter 专属配置应被 omit，不透传到 antd Form
            labelWidth: 120,
            defaultCollapsed: false,
            span: 6,
            layout: 'vertical',
            optionRender: false,
            hiddenNum: 3,
          } as never
        }
        rowKey="name"
      />,
    );
    expect(await screen.findByPlaceholderText('添加筛选…')).toBeTruthy();
    expect(
      container.querySelector('.ant-pro-form-compact-filter-search-wrap-mode'),
    ).toBeTruthy();
    await waitFor(() =>
      expect(
        document
          .querySelector('.ant-input-search-btn')
          ?.getAttribute('aria-label'),
      ).toBe('执行查询'),
    );
    const unknownPropWarnings = errorSpy.mock.calls.filter((call) =>
      call.some(
        (arg) =>
          typeof arg === 'string' &&
          (arg.includes('Unknown prop') ||
            arg.includes('React does not recognize')),
      ),
    );
    expect(unknownPropWarnings).toHaveLength(0);
    errorSpy.mockRestore();
  });

  it('🪕 dateRange/digitRange/multiple params and transform reach request', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      {
        title: '渠道',
        dataIndex: 'channel',
        valueType: 'select',
        valueEnum: { online: '线上', store: '门店' },
        fieldProps: { mode: 'multiple' },
      },
      { title: '金额', dataIndex: 'amount', valueType: 'digitRange' },
      { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateRange' },
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理' },
        search: {
          transform: (value: string) => ({ statusCode: value }),
        },
      },
    ];
    render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        form={{
          initialValues: {
            channel: ['online'],
            amount: [10, 20],
            createdAt: [dayjs('2026-12-01'), dayjs('2026-12-03')],
            status: 'open',
          },
        }}
        rowKey="channel"
      />,
    );
    await screen.findByTestId('compact-filter-tag-channel');
    expect(
      screen.getByTestId('compact-filter-tag-amount').textContent,
    ).toContain('10 - 20');
    expect(
      screen.getByTestId('compact-filter-tag-createdAt').textContent,
    ).toContain('2026-12-01 - 2026-12-03');
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      const params = request.mock.calls.at(-1)?.[0];
      expect(params).toEqual(
        expect.objectContaining({
          channel: ['online'],
          amount: [10, 20],
          createdAt: ['2026-12-01', '2026-12-03'],
          statusCode: 'open',
        }),
      );
    });
  });

  it('🪕 syncToUrl params show as tags and clear removes them', async () => {
    window.history.replaceState(null, '', '/?status=open');
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const columns: ProColumns[] = [
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理', closed: '已完成' },
      },
    ];
    render(
      <ProTable
        columns={columns}
        request={request}
        search={{ filterType: 'compact' }}
        form={{ syncToUrl: true }}
        rowKey="status"
      />,
    );
    expect(
      (await screen.findByTestId('compact-filter-tag-status')).textContent,
    ).toContain('待处理');
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-status')).toBeFalsy();
      expect(window.location.search).not.toContain('status=');
    });
    window.history.replaceState(null, '', '/');
  });
  it('🪕 search.form instance drives light and compact search forms', async () => {
    const { Form } = await import('antd');
    const React = await import('react');
    const Wrapper = ({ filterType }: { filterType: 'light' | 'compact' }) => {
      const [form] = Form.useForm();
      return (
        <>
          <button
            type="button"
            onClick={() => form.setFieldsValue({ status: 'closed' })}
          >
            外部设置
          </button>
          <ProTable
            columns={[
              {
                title: '状态',
                dataIndex: 'status',
                valueType: 'select',
                valueEnum: { open: '待处理', closed: '已完成' },
              },
            ]}
            request={async () => ({ data: [], success: true })}
            search={{ filterType, form }}
            rowKey="status"
          />
        </>
      );
    };
    const { rerender } = render(<Wrapper filterType="compact" />);
    await screen.findByTestId('compact-filter-add');
    fireEvent.click(screen.getByText('外部设置'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-status').textContent,
      ).toContain('已完成'),
    );
    rerender(<Wrapper filterType="light" />);
    await waitFor(() =>
      expect(document.querySelector('.ant-pro-form-light-filter')).toBeTruthy(),
    );
    fireEvent.click(screen.getByText('外部设置'));
    await waitFor(() => expect(document.body.textContent).toContain('已完成'));
    void React;
  });

  it('🪕 explicit search.ignoreRules=false is honored for compact', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    render(
      <ProTable
        columns={[
          {
            title: '名称',
            dataIndex: 'name',
            formItemProps: { rules: [{ required: true, message: '必填' }] },
          },
        ]}
        request={request}
        search={{ filterType: 'compact', ignoreRules: false }}
        manualRequest
        rowKey="name"
      />,
    );
    await screen.findByTestId('compact-filter-add');
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(document.body.textContent).toContain('必填'));
    expect(request).not.toHaveBeenCalled();
  });

  it('🪕 type=form with compact search config still renders the form', async () => {
    render(
      <ProTable
        type="form"
        columns={[{ title: '名称', dataIndex: 'name' }]}
        search={{ filterType: 'compact' }}
        rowKey="name"
      />,
    );
    await waitFor(() =>
      expect(document.querySelector('.ant-form')).toBeTruthy(),
    );
    expect(document.body.textContent).toContain('名称');
  });

  it('🪕 toolBarRender=false keeps compact search node and initial request', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    render(
      <ProTable
        columns={[{ title: '名称', dataIndex: 'name' }]}
        request={request}
        search={{ filterType: 'compact' }}
        toolBarRender={false}
        rowKey="name"
      />,
    );
    expect(await screen.findByTestId('compact-filter-add')).toBeTruthy();
    await waitFor(() => expect(request).toHaveBeenCalled());
  });

  it('🪕 search.ignoreRules=false also gates first auto query', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    render(
      <ProTable
        columns={[
          {
            title: '名称',
            dataIndex: 'name',
            formItemProps: { rules: [{ required: true, message: '必填' }] },
          },
        ]}
        request={request}
        search={{ filterType: 'compact', ignoreRules: false }}
        rowKey="name"
      />,
    );
    await screen.findByTestId('compact-filter-add');
    // 首次自动查询应先校验：必填未满足时不发请求（与手动提交口径一致）
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(request).not.toHaveBeenCalled();
  });

  it('🪕 clear is not blocked by required rules when ignoreRules=false', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const onReset = vi.fn();
    render(
      <ProTable
        columns={[
          {
            title: '名称',
            dataIndex: 'name',
            formItemProps: { rules: [{ required: true, message: '必填' }] },
          },
        ]}
        request={request}
        search={{ filterType: 'compact', ignoreRules: false }}
        form={{ initialValues: { name: 'x' } }}
        onReset={onReset}
        rowKey="name"
      />,
    );
    expect(await screen.findByTestId('compact-filter-tag-name')).toBeTruthy();
    await waitFor(() => expect(request).toHaveBeenCalled());
    const callsBeforeClear = request.mock.calls.length;
    // 清除全部条件不走必填校验：空条件重新查询且 ProTable.onReset 执行
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
      expect(request.mock.calls.length).toBeGreaterThan(callsBeforeClear);
    });
    expect(request.mock.calls.at(-1)?.[0].name).toBeUndefined();
    expect(onReset).toHaveBeenCalled();
  });

  it('🪕 throwing search.onClear does not leak clear flag into next reset', async () => {
    const request = vi.fn().mockResolvedValue({ data: [], success: true });
    const onReset = vi.fn();
    const onClear = vi.fn(() => {
      throw new Error('onClear boom');
    });
    // React 事件处理中的异常会打到 console，静默掉避免污染测试输出
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <ProTable
          columns={[
            {
              title: '名称',
              dataIndex: 'name',
              formItemProps: { rules: [{ required: true, message: '必填' }] },
            },
          ]}
          request={request}
          search={{ filterType: 'compact', ignoreRules: false, onClear }}
          form={{ initialValues: { name: 'x' } }}
          onReset={onReset}
          rowKey="name"
        />,
      );
      expect(await screen.findByTestId('compact-filter-tag-name')).toBeTruthy();
      await waitFor(() => expect(request).toHaveBeenCalled());
      // onClear 抛错：清除仍应以空条件通知表格（标记被本次 onReset 消费），
      // 不能残留到下一次普通重置
      expect(() =>
        fireEvent.click(screen.getByTestId('compact-filter-clear')),
      ).toThrow('onClear boom');
      // onReset 执行即证明清除标记被本次通知消费（ignoreRules=false
      // 下若误读/残留，必填校验会阻断 resetLogic，onReset 不执行）
      await waitFor(() => expect(onReset).toHaveBeenCalledTimes(1), {
        timeout: 8000,
      });
      expect(request).toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
