import {
  BetaSchemaForm,
  CompactFilter,
  ProConfigProvider,
  ProForm,
  ProFormGroup,
  ProFormSelect,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { ConfigProvider, Form } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { textRangeValueTypeMap } from '../../demos/form/query-filter/compact-filter-text-range';
import type { ProFormInstance } from '../../src/form';
import { enUSIntl } from '../../src/provider/intlInstances';

describe('CompactFilter', () => {
  // Popover 关闭动画期间内容仍在 DOM（jsdom 无 transitionend），以 leave/hidden 状态判定关闭
  const expectPanelClosed = async (testId: string) => {
    await waitFor(() => {
      const panel = screen.queryByTestId(testId);
      const popoverClass =
        panel?.closest('.ant-popover, .custom-popover')?.className ?? '';
      expect(
        !panel ||
          popoverClass.includes('-popover-hidden') ||
          popoverClass.includes('-leave'),
      ).toBe(true);
    });
  };

  it('🪕 should render antd Input.Search box with right search button, allowClear and tail add area', async () => {
    const { container } = render(
      <CompactFilter>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-compact-filter'),
      ).toBeTruthy();
    });
    // 框体为 antd Input.Search：affix wrapper + 右侧 enterButton 搜索按钮
    expect(container.querySelector('.ant-input-search')).toBeTruthy();
    expect(container.querySelector('.ant-input-affix-wrapper')).toBeTruthy();
    const searchBtn = document.querySelector('.ant-input-search-btn')!;
    expect(searchBtn.className).toContain('ant-btn-color-primary');
    expect(searchBtn.className).toContain('ant-btn-variant-solid');
    // 搜索 icon 为 antd Input.Search 自带（enterButton 默认形态），不自定义
    expect(searchBtn.querySelector('.anticon-search')).toBeTruthy();
    expect(searchBtn.getAttribute('data-testid')).toBeFalsy();
    // 搜索按钮在框体右侧（affix wrapper 之后）
    const affix = container.querySelector('.ant-input-affix-wrapper')!;
    expect(
      affix.compareDocumentPosition(searchBtn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // 无搜索条件时，清除全部与查看全部图标都隐藏
    expect(screen.queryByTestId('compact-filter-clear')).toBeFalsy();
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
    expect(
      container.querySelector('.ant-input-search .ant-input-clear-icon'),
    ).toBeFalsy();
    // 尾部添加区占位文案，无带文字的查询/重置按钮
    expect(screen.getByPlaceholderText('点击此处添加筛选条件')).toBeTruthy();
    expect(screen.queryByText(/^查\s*询$/)).toBeFalsy();
    expect(screen.queryByText(/^重\s*置$/)).toBeFalsy();
    // 未激活的字段不展示为标签
    expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    // 尾部有未提交输入时，按 antd allowClear 直觉清除图标出现
    fireEvent.change(screen.getByPlaceholderText('点击此处添加筛选条件'), {
      target: { value: '耳机' },
    });
    const clearIcon = container.querySelector(
      '.ant-input-search .ant-input-clear-icon',
    )!;
    expect(clearIcon).toBeTruthy();
    expect(clearIcon.querySelector('.anticon-close-circle')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
  });

  it('🪕 clear icon appears when conditions exist', async () => {
    render(
      <CompactFilter initialValues={{ status: 'open' }}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    await screen.findByTestId('compact-filter-tag-status');
    // 有条件时清除按钮为 antd allowClear 形态（clear-icon + close-circle 图标）
    const clearBtn = screen.getByTestId('compact-filter-clear');
    expect(clearBtn.className).toContain('ant-input-clear-icon');
    expect(clearBtn.querySelector('.anticon-close-circle')).toBeTruthy();
    // 未溢出时查看全部仍隐藏
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
  });

  it('🪕 should show tag for initialValues field with valueEnum text', async () => {
    render(
      <CompactFilter initialValues={{ status: 'open' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    const tag = await screen.findByTestId('compact-filter-tag-status');
    expect(tag.textContent).toContain('状态');
    expect(tag.textContent).toContain('待处理');
  });

  it('🪕 should respect defaultActiveFields', async () => {
    render(
      <CompactFilter defaultActiveFields={['name']}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );

    expect(await screen.findByTestId('compact-filter-tag-name')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-tag-code')).toBeFalsy();
  });

  it('🪕 manual submit: editing tag does not trigger onFinish until query clicked', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.input
          name="name"
          label="名称"
          fieldProps={{ placeholder: '请输入名称' }}
        />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));

    // 文本字段原地编辑，回车提交到标签
    const input = await screen.findByPlaceholderText('请输入名称');
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    // 手动提交：编辑标签不触发 onFinish
    expect(onFinish).not.toHaveBeenCalled();
    // 不再展示「条件已修改」提示文案
    expect(screen.queryByText('条件已修改，点击查询生效')).toBeFalsy();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'hello' }),
      );
    });
  });

  it('🪕 clicking empty text tag again keeps it in inline edit', async () => {
    render(
      <CompactFilter>
        <CompactFilter.input
          name="name"
          label="商品名称"
          fieldProps={{ placeholder: '请输入商品名称' }}
        />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const tag = await screen.findByTestId('compact-filter-tag-name');
    const input = await screen.findByPlaceholderText('请输入商品名称');
    expect(document.activeElement).toBe(input);

    // 还没输入时再次点击当前标签（标签名区域）：不能失焦删掉空标签，
    // 应阻止默认失焦并保持原地编辑、聚焦输入框。
    const notPrevented = fireEvent.mouseDown(screen.getByText('商品名称:'));
    expect(notPrevented).toBe(false);
    expect(screen.getByTestId('compact-filter-tag-name')).toBe(tag);
    expect(document.activeElement).toBe(input);

    // 之后仍可正常输入并回车提交
    fireEvent.change(input, { target: { value: '耳机' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-name').textContent,
      ).toContain('耳机');
    });
  });

  it('🪕 removing tag clears value on next submit', async () => {
    const onFinish = vi.fn();
    const { container } = render(
      <CompactFilter
        initialValues={{ name: 'hello', status: 'open' }}
        onFinish={onFinish}
      >
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    await screen.findByTestId('compact-filter-tag-name');
    fireEvent.click(screen.getByTestId('compact-filter-tag-close-name'));

    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    });
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalled();
    });
    const values = onFinish.mock.calls[0][0];
    expect(values.name).toBeUndefined();
    expect(values.status).toBe('open');
    expect(
      container.querySelector('.ant-pro-form-compact-filter'),
    ).toBeTruthy();
  });

  it('🪕 clear button clears all conditions instead of restoring initial', async () => {
    const onFinish = vi.fn();
    const onReset = vi.fn();
    render(
      <CompactFilter
        initialValues={{ name: 'initial' }}
        onFinish={onFinish}
        onReset={onReset}
      >
        <CompactFilter.input
          name="name"
          label="名称"
          fieldProps={{ placeholder: '请输入名称' }}
        />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );

    // 初始 name 标签在，添加 code 后点清除
    expect(await screen.findByTestId('compact-filter-tag-name')).toBeTruthy();
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-code'));
    expect(await screen.findByTestId('compact-filter-tag-code')).toBeTruthy();

    // 清除按钮（allowClear 形态）清除所有条件，包括初始条件
    fireEvent.click(screen.getByTestId('compact-filter-clear'));

    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-code')).toBeFalsy();
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    });
    // 清除后无条件，清除全部与查看全部图标隐藏
    expect(screen.queryByTestId('compact-filter-clear')).toBeFalsy();
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
    // 立即以空条件通知 onReset，不触发 onFinish
    expect(onReset).toHaveBeenCalledWith({});
    expect(onFinish).not.toHaveBeenCalled();

    // 清除后点搜索，提交的也是空条件
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalled();
    });
    expect(onFinish.mock.calls[0][0].name).toBeUndefined();
    expect(onFinish.mock.calls[0][0].code).toBeUndefined();
  });

  it('🪕 should expose field helpers aligned with LightFilter', () => {
    const helpers = [
      'input',
      'password',
      'text',
      'textArea',
      'select',
      'searchSelect',
      'treeSelect',
      'cascader',
      'digit',
      'digitRange',
      'slider',
      'date',
      'dateTime',
      'time',
      'timeRange',
      'dateRange',
      'dateTimeRange',
      'weekRange',
      'monthRange',
      'quarterRange',
      'yearRange',
      'timePickerRange',
      'checkboxGroup',
      'fieldSet',
      'switch',
    ] as const;
    expect(helpers).toHaveLength(25);
    helpers.forEach((helper) => {
      expect(typeof CompactFilter[helper]).toBe('function');
    });
  });

  it('🪕 overflow=wrap wraps tags', async () => {
    const { container } = render(
      <CompactFilter overflow="wrap" defaultActiveFields={['name']}>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-compact-filter-tags-wrap-mode'),
      ).toBeTruthy();
    });
  });

  it('🪕 ignoreRules clears validation rules', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} ignoreRules>
        <CompactFilter.input
          name="requiredField"
          label="Required"
          rules={[{ required: true }]}
        />
      </CompactFilter>,
    );

    await waitFor(() => expect(formRef.current).toBeTruthy());
    await expect(formRef.current?.validateFields()).resolves.toEqual({});
  });

  it('🪕 BetaSchemaForm layoutType=CompactFilter renders CompactFilter', async () => {
    const onFinish = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        layoutType="CompactFilter"
        onFinish={onFinish}
        columns={[
          {
            title: '名称',
            dataIndex: 'name',
            valueType: 'text',
            fieldProps: { placeholder: '请输入名称' },
          },
          {
            title: '状态',
            dataIndex: 'status',
            valueType: 'select',
            valueEnum: { open: '待处理', closed: '已完成' },
          },
        ]}
      />,
    );

    await waitFor(() => {
      expect(
        container.querySelector('.ant-pro-form-compact-filter'),
      ).toBeTruthy();
    });
    // 断言实际渲染的是 CompactFilter 而非静默降级的 QueryFilter
    expect(container.querySelector('.ant-pro-query-filter')).toBeFalsy();

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const input = container.querySelector(
      '.ant-pro-form-compact-filter-tag-input',
    )!;
    fireEvent.change(input, { target: { value: 'schema' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'schema' }),
      );
    });
  });
  it('🪕 single select: field panel switches to option list, click fills tag and closes', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    // 点尾部添加区弹出字段列表（只列未选字段）
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    expect(await screen.findByTestId('compact-filter-add-panel')).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-add-status'));

    // 框内立即插入空标签，面板原地切换为纯文本选项列表
    const tag = await screen.findByTestId('compact-filter-tag-status');
    expect(tag.textContent).toContain('状态:');
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();

    // 点选立即回填并关闭面板，无确定/取消；手动提交不触发 onFinish
    fireEvent.click(screen.getByTestId('compact-filter-option-status-open'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-status').textContent,
    ).toContain('待处理');
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'open' }),
      );
    });
  });

  it('🪕 multiple select: checkbox list with confirm/cancel, values joined by |', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上', store: '线下', partner: '合作' }}
          fieldProps={{ mode: 'multiple' }}
        />
      </CompactFilter>,
    );

    // 添加后勾选两项点取消：不回填，新插入的空标签移除
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-channel'));
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.click(screen.getByText('线上'));
    fireEvent.click(screen.getByText('线下'));
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-channel')).toBeFalsy();
    });

    // 再次添加，全选后确定：标签以 | 连接全部值
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-channel'));
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.click(screen.getByText('全选'));
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const tag = screen.getByTestId('compact-filter-tag-channel');
    expect(tag.textContent).toContain('线上 | 线下 | 合作');
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ channel: ['online', 'store', 'partner'] }),
      );
    });
  });

  it('🪕 multiple confirm with nothing checked removes the tag', async () => {
    render(
      <CompactFilter defaultActiveFields={['channel']}>
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上', store: '线下' }}
          fieldProps={{ mode: 'multiple' }}
        />
      </CompactFilter>,
    );

    const tag = await screen.findByTestId('compact-filter-tag-channel');
    fireEvent.click(tag);
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-channel')).toBeFalsy();
    });
  });

  it('🪕 keyword typed in tail area becomes a text condition on Enter', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.input name="keyword" label="关键词" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
      </CompactFilter>,
    );

    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: '耳机' } });
    fireEvent.keyDown(tail, { key: 'Enter' });

    const tag = await screen.findByTestId('compact-filter-tag-keyword');
    expect(tag.textContent).toContain('关键词: 耳机');
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: '耳机' }),
      );
    });
  });

  it('🪕 range panel cancel removes newly added empty tag', async () => {
    render(
      <CompactFilter>
        <CompactFilter.dateRange name="createdAt" label="创建时间" />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-createdAt'));
    expect(
      await screen.findByTestId('compact-filter-tag-createdAt'),
    ).toBeTruthy();
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();

    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-createdAt')).toBeFalsy();
    });
    await expectPanelClosed('compact-filter-panel');
  });

  it('🪕 Esc closes the field panel', async () => {
    render(
      <CompactFilter>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    expect(await screen.findByTestId('compact-filter-add-panel')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    await expectPanelClosed('compact-filter-add-panel');
  });

  it('🪕 allowClear icon clears keyword and all conditions', async () => {
    const onReset = vi.fn();
    render(
      <CompactFilter initialValues={{ status: 'open' }} onReset={onReset}>
        <CompactFilter.input name="keyword" label="关键词" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    await screen.findByTestId('compact-filter-tag-status');
    // 尾部输入关键字后，antd allowClear 图标出现（无 testid 的那个）
    const tail = screen.getByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: '耳机' } });
    const clearIcon = document.querySelector(
      '.ant-input-clear-icon:not([data-testid])',
    )!;
    expect(clearIcon).toBeTruthy();
    fireEvent.click(clearIcon);

    // 关键字清空，所有条件一并清除（初始 status 标签也消失）
    await waitFor(() => {
      expect(
        (
          screen.getByPlaceholderText(
            '点击此处添加筛选条件',
          ) as HTMLInputElement
        ).value,
      ).toBe('');
      expect(screen.queryByTestId('compact-filter-tag-status')).toBeFalsy();
    });
    expect(onReset).toHaveBeenCalledWith({});
  });

  it('🪕 right search button commits typed keyword and queries together', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );

    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: '键盘' } });
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ keyword: '键盘' }),
      );
    });
    expect(
      screen.getByTestId('compact-filter-tag-keyword').textContent,
    ).toContain('关键词: 键盘');
  });

  it('🪕 size/variant/status/disabled pass through to antd Input', async () => {
    const { container } = render(
      <CompactFilter
        size="small"
        variant="filled"
        status="error"
        disabled
        initialValues={{ name: 'a' }}
      >
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );

    const affix = await waitFor(() => {
      const el = container.querySelector('.ant-input-affix-wrapper');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(affix.className).toContain('ant-input-filled');
    expect(affix.className).toContain('ant-input-status-error');
    expect(affix.className).toContain('ant-input-affix-wrapper-sm');
    expect(
      (screen.getByPlaceholderText('点击此处添加筛选条件') as HTMLInputElement)
        .disabled,
    ).toBe(true);
    expect(
      (document.querySelector('.ant-input-search-btn')! as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    // 标签删除 icon 仍在，但 disabled 时不可用
    const tagClose = screen.getByTestId(
      'compact-filter-tag-close-name',
    ) as HTMLButtonElement;
    expect(tagClose.querySelector('.anticon-close')).toBeTruthy();
    expect(tagClose.disabled).toBe(true);
  });

  it('🪕 view-all icon appears only on overflow and lists all tags', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ name: 'a', code: 'b', city: 'c' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.input name="city" label="城市" />
      </CompactFilter>,
    );

    await screen.findByTestId('compact-filter-tag-name');
    // jsdom 无布局：模拟标签区溢出后触发 resize 重新测量
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags',
    )!;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      value: 900,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      value: 300,
      configurable: true,
    });
    fireEvent(window, new Event('resize'));

    const viewAll = await screen.findByTestId('compact-filter-view-all');
    fireEvent.click(viewAll);
    const allPanel = await screen.findByTestId('compact-filter-all-panel');
    expect(allPanel.textContent).toContain('名称: a');
    expect(allPanel.textContent).toContain('编码: b');
    expect(allPanel.textContent).toContain('城市: c');
  });
  it('🪕 clicking a tag while add panel is open switches to its value panel', async () => {
    render(
      <CompactFilter initialValues={{ status: 'open' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    expect(await screen.findByTestId('compact-filter-add-panel')).toBeTruthy();
    // 面板开着时点已有标签：切换到该字段选值面板，不被 outside dismiss 关掉
    fireEvent.click(screen.getByTestId('compact-filter-tag-status'));
    expect(
      await screen.findByTestId('compact-filter-option-status-closed'),
    ).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-option-status-closed'));
    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-status').textContent,
      ).toContain('已完成');
    });
  });

  it('🪕 clicking multiple row text or panel blank does not dismiss panel', async () => {
    render(
      <CompactFilter>
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上', store: '线下' }}
          fieldProps={{ mode: 'multiple' }}
        />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-channel'));
    const panel = await screen.findByTestId('compact-filter-panel');
    // 点多选行文字（非 checkbox 本体）：勾选且面板不关、不跳回添加面板
    fireEvent.click(screen.getByText('线上'));
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-add-panel')).toBeFalsy();
    const checkbox = screen.getByTestId(
      'compact-filter-option-channel-online',
    ) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    // 点面板空白处不关
    fireEvent.click(panel);
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-channel').textContent,
    ).toContain('线上');
  });

  it('🪕 picking a date in dateRange panel does not dismiss panel', async () => {
    render(
      <CompactFilter>
        <CompactFilter.dateRange name="createdAt" label="创建时间" />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-createdAt'));
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();
    // 打开日期选择器并选一个日期：嵌套弹层点击不能关选值面板
    const pickerInput = document.querySelector(
      '.ant-picker-input input',
    ) as HTMLElement;
    fireEvent.mouseDown(pickerInput);
    fireEvent.click(pickerInput);
    const cell = await waitFor(() => {
      const el = document.querySelector(
        '.ant-picker-cell-in-view .ant-picker-cell-inner',
      );
      expect(el).toBeTruthy();
      return el as HTMLElement;
    });
    fireEvent.mouseDown(cell);
    fireEvent.click(cell);
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-add-panel')).toBeFalsy();
  });

  it('🪕 clicking outside the component dismisses panel', async () => {
    render(
      <CompactFilter>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    expect(await screen.findByTestId('compact-filter-add-panel')).toBeTruthy();
    fireEvent.mouseDown(document.body);
    await expectPanelClosed('compact-filter-add-panel');
  });

  it('🪕 fields wrapped in a Fragment are collected; clicking tail input opens add panel', async () => {
    // 回归：demo 把字段包在 Fragment 里复用时字段收集为空，
    // 点击 input 没有任何筛选面板出现（StackBlitz 实测）。
    const filterFields = (
      <>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ pending: '待发货', done: '已完成' }}
        />
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上商城', store: '线下门店' }}
          fieldProps={{ mode: 'multiple' }}
        />
        <CompactFilter.dateRange name="createdAt" label="下单时间" />
      </>
    );
    render(
      <CompactFilter
        initialValues={{ status: 'pending' }}
        defaultActiveFields={['status']}
      >
        {filterFields}
      </CompactFilter>,
    );
    // 初始标签与尾部占位文案都应出现
    expect(
      (await screen.findByTestId('compact-filter-tag-status')).textContent,
    ).toContain('待发货');
    const tail = screen.getByPlaceholderText('点击此处添加筛选条件');
    // 真实浏览器点击序列：mousedown -> focus -> mouseup -> click
    fireEvent.mouseDown(tail);
    fireEvent.focus(tail);
    fireEvent.mouseUp(tail);
    fireEvent.click(tail);
    expect(await screen.findByTestId('compact-filter-add-panel')).toBeTruthy();
    // 点字段原地切换为选值面板
    fireEvent.click(screen.getByTestId('compact-filter-add-channel'));
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();
    expect(screen.getByTestId('compact-filter-tag-channel')).toBeTruthy();
  });

  it('🪕 clicking tail area when all fields selected shows no-more hint', async () => {
    render(
      <CompactFilter initialValues={{ status: 'open' }}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-status');
    // 全部字段都已选择：点击添加区提示没有更多筛选条件，而不是无反应
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    const hint = await screen.findByTestId('compact-filter-no-more');
    expect(hint.textContent).toContain('没有更多筛选条件了');
  });

  it('🪕 overflowing tags scroll to tail so last tag is fully visible', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ name: 'a', code: 'b', city: 'c' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.input name="city" label="城市" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-city');
    // jsdom 无布局：模拟标签区溢出，resize 后应滚到最大距离（尾部）
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags',
    ) as HTMLElement;
    let scrollLeft = 0;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      value: 900,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      value: 300,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'scrollLeft', {
      get: () => scrollLeft,
      set: (value: number) => {
        scrollLeft = value;
      },
      configurable: true,
    });
    fireEvent(window, new Event('resize'));
    await waitFor(() => {
      expect(scrollLeft).toBe(900);
    });
  });
  it('🪕 overflow shows overlay scrollbar thumb that drags scrollLeft', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ name: 'a', code: 'b', city: 'c' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.input name="city" label="城市" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-city');
    // 未溢出时不渲染 overlay 滚动条
    expect(screen.queryByTestId('compact-filter-scrollbar')).toBeFalsy();
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags',
    ) as HTMLElement;
    let scrollLeft = 0;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      value: 900,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      value: 300,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'scrollLeft', {
      get: () => scrollLeft,
      set: (value: number) => {
        scrollLeft = value;
      },
      configurable: true,
    });
    fireEvent(window, new Event('resize'));
    const scrollbar = await screen.findByTestId('compact-filter-scrollbar');
    const thumb = screen.getByTestId('compact-filter-scrollbar-thumb');
    // 两阶段可见性与颜色区分：hover 框体显示浅色 thumb，
    // 鼠标移到滚动条本身（抓手）时自身保持可见且 thumb 加深。
    const cssText = Array.from(document.querySelectorAll('style'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    expect(cssText).toContain('-box-wrap:hover');
    expect(cssText).toContain('-scrollbar:hover');
    expect(cssText).toContain('-scrollbar-thumb:hover');
    expect(cssText).toContain('-scrollbar-dragging');
    expect(cssText).toContain('-scrollbar-dragging-body');
    expect(cssText).toContain('cursor:grabbing!important');
    // thumb 宽度 = clientWidth^2 / scrollWidth = 100，贴尾时 left = 200
    await waitFor(() => {
      expect((thumb as HTMLElement).style.width).toBe('100px');
      expect((thumb as HTMLElement).style.left).toBe('200px');
    });
    // 拖拉 thumb 向左 100px：travel=200、maxScroll=600，scrollLeft 减少 300
    scrollbar.getBoundingClientRect = () =>
      ({ left: 0, width: 300 }) as DOMRect;
    fireEvent.pointerDown(thumb, { clientX: 250 });
    // drag 开始后 grabbing 光标提升到 body，指针移出滚动条也保持，松开才移除
    expect(
      document.body.classList.contains(
        'ant-pro-form-compact-filter-scrollbar-dragging-body',
      ),
    ).toBe(true);
    fireEvent.pointerMove(window, { clientX: 150 });
    expect(
      document.body.classList.contains(
        'ant-pro-form-compact-filter-scrollbar-dragging-body',
      ),
    ).toBe(true);
    fireEvent.pointerUp(window);
    expect(
      document.body.classList.contains(
        'ant-pro-form-compact-filter-scrollbar-dragging-body',
      ),
    ).toBe(false);
    expect(scrollLeft).toBe(600);
  });

  it('🪕 onValuesChange fires for tag add/edit/remove with transformed values', async () => {
    const onValuesChange = vi.fn();
    render(
      <CompactFilter onValuesChange={onValuesChange}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
          transform={(value: string) => ({ statusCode: value })}
        />
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上', store: '门店' }}
          fieldProps={{ mode: 'multiple' }}
        />
      </CompactFilter>,
    );
    // 单选（transform 改名）
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-status'));
    fireEvent.click(
      await screen.findByTestId('compact-filter-option-status-open'),
    );
    await waitFor(() =>
      expect(onValuesChange).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 'open' }),
        expect.objectContaining({ statusCode: 'open' }),
      ),
    );
    // 多选确定
    onValuesChange.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-channel'));
    fireEvent.click(
      await screen.findByTestId('compact-filter-option-channel-online'),
    );
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(onValuesChange).toHaveBeenCalledWith(
        expect.objectContaining({ channel: ['online'] }),
        expect.objectContaining({ channel: ['online'], statusCode: 'open' }),
      ),
    );
    // 文本原地编辑
    onValuesChange.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const input = document.querySelector(
      '.ant-pro-form-compact-filter-tag-input',
    )!;
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(onValuesChange).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'hello' }),
        expect.objectContaining({ name: 'hello' }),
      ),
    );
    // 删除标签
    onValuesChange.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-tag-close-name'));
    await waitFor(() => {
      expect(onValuesChange).toHaveBeenCalled();
      const [changed, all] = onValuesChange.mock.calls.at(-1)!;
      expect(changed.name).toBeUndefined();
      expect(all.name).toBeUndefined();
      expect(all.statusCode).toBe('open');
    });
  });

  it('🪕 generic panel cancel rolls back and emits correction onValuesChange', async () => {
    const onValuesChange = vi.fn();
    render(
      <CompactFilter
        initialValues={{ amount: 10 }}
        onValuesChange={onValuesChange}
      >
        <CompactFilter.digit name="amount" label="金额" />
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-amount');
    expect(tag.textContent).toContain('10');
    fireEvent.click(tag);
    const panel = await screen.findByTestId('compact-filter-panel');
    const input = panel.querySelector('input')!;
    fireEvent.change(input, { target: { value: '99' } });
    fireEvent.blur(input);
    await waitFor(() =>
      expect(onValuesChange).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 99 }),
        expect.objectContaining({ amount: 99 }),
      ),
    );
    onValuesChange.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() => {
      expect(onValuesChange).toHaveBeenCalledWith(
        expect.objectContaining({ amount: 10 }),
        expect.objectContaining({ amount: 10 }),
      );
      expect(
        screen.getByTestId('compact-filter-tag-amount').textContent,
      ).toContain('10');
    });
  });

  it('🪕 password tag text is masked', async () => {
    render(
      <CompactFilter initialValues={{ pwd: 'secret123', token: 'abc' }}>
        <CompactFilter.password name="pwd" label="密码" />
        <ProForm.Item name="token" label="令牌">
          <input />
        </ProForm.Item>
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-pwd');
    expect(tag.textContent).toContain('••••••');
    expect(tag.textContent).not.toContain('secret123');
    expect(tag.getAttribute('title')).not.toContain('secret123');
  });

  it('🪕 keyword with no text field still searches on Enter and button', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
      </CompactFilter>,
    );
    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: 'kw' } });
    fireEvent.keyDown(tail, { key: 'Enter' });
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(2));
  });

  it('🪕 submitButtonProps false: plain input clear clears all conditions', async () => {
    const onReset = vi.fn();
    render(
      <CompactFilter
        initialValues={{ name: 'a' }}
        onReset={onReset}
        submitter={{ submitButtonProps: false }}
      >
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    expect(document.querySelector('.ant-input-search-btn')).toBeFalsy();
    const tail = screen.getByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: 'x' } });
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
      expect(onReset).toHaveBeenCalledWith({});
      expect((tail as HTMLInputElement).value).toBe('');
    });
  });

  it('🪕 disabled options and disabled fields cannot be picked or edited', async () => {
    render(
      <CompactFilter initialValues={{ locked: 'x' }}>
        <CompactFilter.select
          name="status"
          label="状态"
          options={[
            { label: '可用', value: 'a' },
            { label: '禁用项', value: 'b', disabled: true },
          ]}
        />
        <CompactFilter.select
          name="channel"
          label="渠道"
          fieldProps={{ mode: 'multiple' }}
          valueEnum={{
            online: { text: '线上' },
            store: { text: '门店', disabled: true },
          }}
        />
        <CompactFilter.input
          name="locked"
          label="锁定"
          fieldProps={{ disabled: true }}
        />
        <CompactFilter.input
          name="cannotAdd"
          label="不可添加"
          fieldProps={{ disabled: true }}
        />
      </CompactFilter>,
    );
    // 已有 disabled 字段标签不可编辑/删除
    const lockedTag = await screen.findByTestId('compact-filter-tag-locked');
    expect(
      (
        screen.getByTestId(
          'compact-filter-tag-close-locked',
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.click(lockedTag);
    expect(screen.queryByTestId('compact-filter-panel')).toBeFalsy();
    // 添加列表中 disabled 字段不可添加
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    expect(
      (
        (await screen.findByTestId(
          'compact-filter-add-cannotAdd',
        )) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    // 单选 disabled 选项不可选
    fireEvent.click(screen.getByTestId('compact-filter-add-status'));
    const disabledOption = (await screen.findByTestId(
      'compact-filter-option-status-b',
    )) as HTMLButtonElement;
    expect(disabledOption.disabled).toBe(true);
    fireEvent.click(disabledOption);
    expect(
      screen.getByTestId('compact-filter-tag-status').textContent,
    ).not.toContain('禁用项');
    fireEvent.click(screen.getByTestId('compact-filter-option-status-a'));
    // 多选 disabled 选项 + 全选只选可用项
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-channel'));
    const storeCheckbox = await screen.findByTestId(
      'compact-filter-option-channel-store',
    );
    expect(
      storeCheckbox.querySelector('input')?.disabled ??
        (storeCheckbox as HTMLInputElement).disabled,
    ).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-select-all'));
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() => {
      const text = screen.getByTestId('compact-filter-tag-channel').textContent;
      expect(text).toContain('线上');
      expect(text).not.toContain('门店');
    });
  });

  it.each([
    { kind: 'select', multiple: false },
    { kind: 'select', multiple: true },
    { kind: 'searchSelect', multiple: true },
  ] as const)(
    '🪕 $kind preserves labeled values with static options (multiple=$multiple)',
    async ({ kind, multiple }) => {
      const onFinish = vi.fn();
      const Field = CompactFilter[kind];
      const city = { label: '杭州', value: 'hz' };
      render(
        <CompactFilter onFinish={onFinish}>
          <Field
            name="city"
            label="城市"
            options={[city]}
            fieldProps={
              kind === 'select'
                ? {
                    labelInValue: true,
                    mode: multiple ? 'multiple' : undefined,
                  }
                : undefined
            }
          />
        </CompactFilter>,
      );

      fireEvent.click(await screen.findByTestId('compact-filter-add'));
      fireEvent.click(await screen.findByTestId('compact-filter-add-city'));
      const panel = await screen.findByTestId('compact-filter-panel');
      const select = panel.querySelector('.ant-select');
      if (select) fireEvent.mouseDown(select);
      fireEvent.click(await screen.findByText('杭州'));
      const confirm = screen.queryByTestId('compact-filter-confirm');
      if (confirm) fireEvent.click(confirm);
      await expectPanelClosed('compact-filter-panel');
      expect(
        screen.getByTestId('compact-filter-tag-city').textContent,
      ).toContain('杭州');

      fireEvent.click(document.querySelector('.ant-input-search-btn')!);
      await waitFor(() => expect(onFinish).toHaveBeenCalled());
      const labeled = expect.objectContaining(city);
      expect(onFinish.mock.calls[0][0].city).toEqual(
        multiple ? [labeled] : labeled,
      );
    },
  );

  it.each(['select', 'searchSelect', 'direct', 'directSearch'] as const)(
    '🪕 clearing an existing labeled multiple %s removes the chip on confirm',
    async (kind) => {
      const Field = {
        select: CompactFilter.select,
        searchSelect: CompactFilter.searchSelect,
        direct: ProFormSelect,
        directSearch: ProFormSelect.SearchSelect,
      }[kind];
      const city = { label: '杭州', value: 'hz' };
      render(
        <CompactFilter initialValues={{ city: [city] }}>
          <Field
            name="city"
            label="城市"
            options={[city]}
            fieldProps={{
              allowClear: true,
              ...((kind === 'select' || kind === 'direct') && {
                mode: 'multiple',
                labelInValue: true,
              }),
            }}
          />
        </CompactFilter>,
      );

      fireEvent.click(await screen.findByTestId('compact-filter-tag-city'));
      const panel = await screen.findByTestId('compact-filter-panel');
      expect(await screen.findByTestId('compact-filter-clear')).toBeTruthy();
      fireEvent.click(panel.querySelector('.ant-select-clear')!);
      await waitFor(() => {
        expect(screen.queryByTestId('compact-filter-clear')).toBeFalsy();
      });
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      await expectPanelClosed('compact-filter-panel');
      expect(screen.queryByTestId('compact-filter-tag-city')).toBeFalsy();
    },
  );

  it.each([
    [false, 'onClickCapture'],
    [true, 'onClickCapture'],
    [false, 'onClick'],
    [true, 'onClick'],
  ] as const)(
    '🪕 reopening a labeled select keeps the latest value (preserve=%s, %s)',
    async (preserve, phase) => {
      const formRef = React.createRef<ProFormInstance>();
      const city = { label: '杭州', value: 'hz' };
      const updated = { label: '上海', value: 'sh' };
      const updateCity = vi.fn().mockImplementationOnce(() => {
        formRef.current?.setFieldsValue({ city: [updated] });
      });
      render(
        <div {...{ [phase]: updateCity }}>
          <CompactFilter formRef={formRef} preserve={preserve}>
            <CompactFilter.select
              name="city"
              label="城市"
              options={[city, updated]}
              fieldProps={{ mode: 'multiple', labelInValue: true }}
            />
          </CompactFilter>
        </div>,
      );

      await waitFor(() => expect(formRef.current).toBeTruthy());
      act(() => formRef.current?.setFieldsValue({ city: [city] }));
      fireEvent.click(await screen.findByTestId('compact-filter-tag-city'));
      const panel = await screen.findByTestId('compact-filter-panel');
      expect(panel.textContent).toContain('上海');
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      await expectPanelClosed('compact-filter-panel');
      expect(formRef.current?.getFieldValue('city')).toEqual([updated]);
    },
  );

  it('🪕 grouped options fall back to generic editor panel', async () => {
    render(
      <CompactFilter>
        <CompactFilter.select
          name="city"
          label="城市"
          fieldProps={{
            options: [
              {
                label: '华东',
                options: [{ label: '上海', value: 'sh' }],
              },
            ],
          }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-city'));
    const panel = await screen.findByTestId('compact-filter-panel');
    // generic 面板有确定/取消且内含原 select 控件，而非假选项列表
    expect(screen.getByTestId('compact-filter-confirm')).toBeTruthy();
    expect(panel.querySelector('.ant-select')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-option-city-sh')).toBeFalsy();
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
  });

  it('🪕 external setFieldsValue/resetFields sync tags', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} initialValues={{ name: 'init' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    await act(async () => {
      formRef.current?.setFieldsValue({ status: 'closed' });
    });
    expect(
      (await screen.findByTestId('compact-filter-tag-status')).textContent,
    ).toContain('已完成');
    await act(async () => {
      formRef.current?.setFieldsValue({ name: undefined });
    });
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy(),
    );
    await act(async () => {
      formRef.current?.resetFields();
    });
    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-name').textContent,
      ).toContain('init');
      expect(screen.queryByTestId('compact-filter-tag-status')).toBeFalsy();
    });
  });

  it('🪕 request async values and late initialValues sync tags', async () => {
    const { rerender } = render(
      <CompactFilter request={async () => ({ status: 'open' })}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    expect(
      (await screen.findByTestId('compact-filter-tag-status')).textContent,
    ).toContain('待处理');
    rerender(
      <CompactFilter initialValues={{ name: 'late' }}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    expect(
      (await screen.findByTestId('compact-filter-tag-name')).textContent,
    ).toContain('late');
  });

  it('🪕 loading and readonly are wired to search button and tags', async () => {
    const { rerender } = render(
      <CompactFilter loading={{ delay: 0 }} initialValues={{ name: 'a' }}>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    await waitFor(() =>
      expect(
        document.querySelector('.ant-input-search-btn')?.className,
      ).toContain('ant-btn-loading'),
    );
    rerender(
      <CompactFilter readonly initialValues={{ name: 'a' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-name');
    expect(
      (screen.getByTestId('compact-filter-tag-close-name') as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(tag);
    expect(
      document.querySelector('.ant-pro-form-compact-filter-tag-input'),
    ).toBeFalsy();
    const tail = screen.getByPlaceholderText(
      '点击此处添加筛选条件',
    ) as HTMLInputElement;
    expect(tail.readOnly).toBe(true);
    fireEvent.click(tail);
    expect(screen.queryByTestId('compact-filter-add-panel')).toBeFalsy();
  });

  it('🪕 clear removes residual values and syncToUrl params', async () => {
    window.history.replaceState(
      null,
      '',
      '/?name=init&statusCode=open&extra=keep',
    );
    const formRef = React.createRef<ProFormInstance>();
    const onReset = vi.fn();
    render(
      <CompactFilter
        formRef={formRef}
        syncToUrl
        extraUrlParams={{ extra: 'keep' }}
        initialValues={{ name: 'init' }}
        onReset={onReset}
      >
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
          transform={(value: string) => ({ statusCode: value })}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    await act(async () => {
      formRef.current?.setFieldsValue({
        status: 'open',
        ghost: 'residual',
      } as Record<string, unknown>);
    });
    await screen.findByTestId('compact-filter-tag-status');
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(onReset).toHaveBeenCalledWith({});
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
      expect(screen.queryByTestId('compact-filter-tag-status')).toBeFalsy();
    });
    const store = formRef.current?.getFieldsValue(true) as Record<
      string,
      unknown
    >;
    expect(store.name).toBeUndefined();
    expect(store.status).toBeUndefined();
    expect(store.ghost).toBeUndefined();
    expect(window.location.search).not.toContain('name=');
    expect(window.location.search).not.toContain('statusCode=');
    expect(window.location.search).toContain('extra=keep');
    window.history.replaceState(null, '', '/');
  });

  it('🪕 boolean and date tags use locale text and valueType formats', async () => {
    render(
      <CompactFilter
        initialValues={{
          enabled: true,
          createdAt: dayjs('2026-12-01 13:14:15'),
          at: dayjs('2026-12-01 13:14:15'),
          range: [dayjs('2026-12-01 01:02:03'), dayjs('2026-12-02 04:05:06')],
          custom: dayjs('2026-12-01'),
        }}
      >
        <CompactFilter.switch name="enabled" label="启用" />
        <CompactFilter.dateTime name="createdAt" label="创建时间" />
        <CompactFilter.time name="at" label="时间" />
        <CompactFilter.dateTimeRange name="range" label="范围" />
        <CompactFilter.date
          name="custom"
          label="自定义"
          fieldProps={{ format: 'DD/MM/YYYY' }}
        />
      </CompactFilter>,
    );
    expect(
      (await screen.findByTestId('compact-filter-tag-enabled')).textContent,
    ).toContain('打开');
    expect(
      screen.getByTestId('compact-filter-tag-createdAt').textContent,
    ).toContain('2026-12-01 13:14:15');
    expect(screen.getByTestId('compact-filter-tag-at').textContent).toContain(
      '13:14:15',
    );
    expect(
      screen.getByTestId('compact-filter-tag-range').textContent,
    ).toContain('2026-12-01 01:02:03 - 2026-12-02 04:05:06');
    expect(
      screen.getByTestId('compact-filter-tag-custom').textContent,
    ).toContain('01/12/2026');
  });

  it('🪕 searchText is search button aria-label; placeholder/resetText apply', async () => {
    render(
      <CompactFilter
        searchText="执行查询"
        resetText="清空全部"
        placeholder="添加条件…"
        initialValues={{ name: 'a' }}
      >
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    expect(screen.getByPlaceholderText('添加条件…')).toBeTruthy();
    await waitFor(() =>
      expect(
        document
          .querySelector('.ant-input-search-btn')
          ?.getAttribute('aria-label'),
      ).toBe('执行查询'),
    );
    expect(
      screen.getByTestId('compact-filter-clear').getAttribute('aria-label'),
    ).toBe('清空全部');
  });

  it('🪕 submitter matrix: false / render false / custom render reset restores initial', async () => {
    const { rerender } = render(
      <CompactFilter submitter={false} initialValues={{ name: 'a' }}>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    expect(document.querySelector('.ant-input-search-btn')).toBeFalsy();
    expect(screen.queryByTestId('compact-filter-clear')).toBeFalsy();
    rerender(
      <CompactFilter
        submitter={{ render: false }}
        initialValues={{ name: 'a' }}
      >
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await waitFor(() =>
      expect(document.querySelector('.ant-input-search-btn')).toBeFalsy(),
    );
    expect(screen.queryByTestId('compact-filter-clear')).toBeFalsy();

    const onReset = vi.fn();
    rerender(
      <CompactFilter
        initialValues={{ name: 'init' }}
        onReset={onReset}
        submitter={{
          render: (props) => [
            <button key="r" type="button" onClick={() => props.reset()}>
              自定义重置
            </button>,
          ],
        }}
      >
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-code'));
    const input = document.querySelector(
      '.ant-pro-form-compact-filter-tag-input',
    )!;
    fireEvent.change(input, { target: { value: 'x' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByTestId('compact-filter-tag-code');
    fireEvent.click(screen.getByText('自定义重置'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-code')).toBeFalsy();
      expect(
        screen.getByTestId('compact-filter-tag-name').textContent,
      ).toContain('init');
      expect(onReset).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'init' }),
      );
    });
    // 自定义 submitter 时框内清除仍清全部
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
      expect(onReset).toHaveBeenLastCalledWith({});
    });
  });

  it('🪕 tagRender, placement and popoverProps are honored', async () => {
    render(
      <CompactFilter
        placement="bottomRight"
        popoverProps={{ classNames: { root: 'my-popover' } }}
        tagRender={({ name, label, valueText, closable, onClose }) => (
          <span data-testid={`custom-tag-${name}`}>
            {label}={valueText}
            {closable ? (
              <button type="button" onClick={onClose}>
                删
              </button>
            ) : null}
          </span>
        )}
        initialValues={{ name: 'a' }}
      >
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );
    expect(
      (await screen.findByTestId('custom-tag-name')).textContent,
    ).toContain('名称=a');
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    await screen.findByTestId('compact-filter-add-panel');
    await waitFor(() =>
      expect(document.querySelector('.my-popover')).toBeTruthy(),
    );
    expect(
      document.querySelector('.ant-popover-placement-bottomRight'),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('删'));
    await waitFor(() =>
      expect(screen.queryByTestId('custom-tag-name')).toBeFalsy(),
    );
  });

  it('🪕 confirmEditor paths: digitRange/dateRange confirm, generic cancel keeps value', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter
        initialValues={{
          createdAt: [dayjs('2026-12-01'), dayjs('2026-12-03')],
          amount: 5,
        }}
        onFinish={onFinish}
      >
        <CompactFilter.digitRange name="price" label="价格" />
        <CompactFilter.dateRange name="createdAt" label="创建时间" />
        <CompactFilter.digit name="amount" label="金额" />
      </CompactFilter>,
    );
    // dateRange 已有值标签文案 + 确定保持
    const dateTag = await screen.findByTestId('compact-filter-tag-createdAt');
    expect(dateTag.textContent).toContain('2026-12-01 - 2026-12-03');
    fireEvent.click(dateTag);
    await screen.findByTestId('compact-filter-panel');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-createdAt').textContent,
      ).toContain('2026-12-01 - 2026-12-03'),
    );
    // digitRange 添加并确定回填
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-price'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const inputs = panel.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: '10' } });
    fireEvent.blur(inputs[0]);
    fireEvent.change(inputs[1], { target: { value: '20' } });
    fireEvent.blur(inputs[1]);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-price').textContent,
      ).toContain('10 - 20'),
    );
    // generic 已有值取消回滚（digit）
    fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
    const digitPanel = await screen.findByTestId('compact-filter-panel');
    const digitInput = digitPanel.querySelector('input')!;
    fireEvent.change(digitInput, { target: { value: '77' } });
    fireEvent.blur(digitInput);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-amount').textContent,
      ).toContain('5'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({
          price: [10, 20],
          amount: 5,
          createdAt: ['2026-12-01', '2026-12-03'],
        }),
      ),
    );
  });

  it('🪕 field helper edit shapes render representative editors', async () => {
    const { container } = render(
      <CompactFilter
        defaultActiveFields={[
          'tags',
          'num',
          'enabled',
          'score',
          'area',
          'tree',
          'pair',
        ]}
      >
        <CompactFilter.checkboxGroup
          name="tags"
          label="标签"
          options={[
            { label: '红', value: 'red' },
            { label: '蓝', value: 'blue' },
          ]}
        />
        <CompactFilter.digit name="num" label="数字" />
        <CompactFilter.switch name="enabled" label="开关" />
        <CompactFilter.slider name="score" label="分数" />
        <CompactFilter.cascader
          name="area"
          label="地区"
          fieldProps={{
            options: [{ label: '浙江', value: 'zj' }],
          }}
        />
        <CompactFilter.treeSelect
          name="tree"
          label="树"
          fieldProps={{
            treeData: [{ title: '根', value: 'root' }],
          }}
        />
        <CompactFilter.fieldSet name="pair" label="组合">
          <ProFormText name="a" />
          <ProFormText name="b" />
        </CompactFilter.fieldSet>
      </CompactFilter>,
    );
    for (const key of [
      'tags',
      'num',
      'enabled',
      'score',
      'area',
      'tree',
      'pair',
    ]) {
      expect(
        await screen.findByTestId(`compact-filter-tag-${key}`),
      ).toBeTruthy();
    }
    // checkboxGroup 多选面板
    fireEvent.click(screen.getByTestId('compact-filter-tag-tags'));
    expect(
      await screen.findByTestId('compact-filter-option-tags-red'),
    ).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-option-tags-red'));
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-tags').textContent,
      ).toContain('红'),
    );
    // digit / switch / slider / cascader / treeSelect / fieldSet 通用面板含控件
    const checks: [string, string][] = [
      ['num', 'input'],
      ['enabled', '.ant-switch'],
      ['score', '.ant-slider'],
      ['area', '.ant-cascader'],
      ['tree', '.ant-tree-select'],
      ['pair', 'input'],
    ];
    for (const [key, selector] of checks) {
      fireEvent.click(screen.getByTestId(`compact-filter-tag-${key}`));
      const panel = await screen.findByTestId('compact-filter-panel');
      await waitFor(() => expect(panel.querySelector(selector)).toBeTruthy());
      fireEvent.click(screen.getByTestId('compact-filter-cancel'));
      await expectPanelClosed('compact-filter-panel');
    }
  });

  it('🪕 BetaSchemaForm passes defaultActiveFields/overflow, dateRange+multiple+transform', async () => {
    const onFinish = vi.fn();
    const { container } = render(
      <BetaSchemaForm
        layoutType="CompactFilter"
        defaultActiveFields={['status']}
        overflow="wrap"
        onFinish={onFinish}
        initialValues={{
          createdAt: [dayjs('2026-12-01'), dayjs('2026-12-03')],
          channel: ['online'],
        }}
        columns={[
          {
            title: '状态',
            dataIndex: 'status',
            valueType: 'select',
            valueEnum: { open: '待处理' },
            transform: (value: string) => ({ statusCode: value }),
          },
          {
            title: '渠道',
            dataIndex: 'channel',
            valueType: 'select',
            valueEnum: { online: '线上', store: '门店' },
            fieldProps: { mode: 'multiple' },
          },
          { title: '创建时间', dataIndex: 'createdAt', valueType: 'dateRange' },
        ]}
      />,
    );
    await screen.findByTestId('compact-filter-tag-status');
    expect(
      container.querySelector('.ant-pro-form-compact-filter-tags-wrap-mode'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('compact-filter-tag-createdAt').textContent,
    ).toContain('2026-12-01 - 2026-12-03');
    expect(
      screen.getByTestId('compact-filter-tag-channel').textContent,
    ).toContain('线上');
    fireEvent.click(screen.getByTestId('compact-filter-tag-status'));
    fireEvent.click(
      await screen.findByTestId('compact-filter-option-status-open'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 'open',
          channel: ['online'],
          createdAt: ['2026-12-01', '2026-12-03'],
        }),
      ),
    );
  });

  it('🪕 empty Enter submits; multiple text fields keyword target; options single select', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.select
          name="level"
          label="等级"
          options={[
            { label: '高', value: 'high' },
            { label: '低', value: 'low' },
          ]}
        />
      </CompactFilter>,
    );
    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    // 关键字落第一个未激活文本字段
    fireEvent.change(tail, { target: { value: 'kw1' } });
    fireEvent.keyDown(tail, { key: 'Enter' });
    fireEvent.keyUp(tail, { key: 'Enter' });
    expect(
      (await screen.findByTestId('compact-filter-tag-name')).textContent,
    ).toContain('kw1');
    // 第二个关键字落下一个未激活文本字段（标签出现后尾部 input 可能重挂载，重新查询）
    const tail2 = screen.getByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail2, { target: { value: 'kw2' } });
    fireEvent.keyDown(tail2, { key: 'Enter' });
    fireEvent.keyUp(tail2, { key: 'Enter' });
    expect(
      (await screen.findByTestId('compact-filter-tag-code')).textContent,
    ).toContain('kw2');
    // options 单选
    fireEvent.click(screen.getByPlaceholderText('点击此处添加筛选条件'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-level'));
    fireEvent.click(
      await screen.findByTestId('compact-filter-option-level-high'),
    );
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-level').textContent,
      ).toContain('高'),
    );
    // 空回车提交
    const emptyTail = screen.getByPlaceholderText('点击此处添加筛选条件');
    fireEvent.keyDown(emptyTail, { key: 'Enter' });
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
  });

  it('🪕 overflow wrap full assertions and view-all panel operations', async () => {
    const { container } = render(
      <CompactFilter
        overflow="wrap"
        initialValues={{ name: 'a', code: 'b', city: 'c' }}
      >
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.input name="city" label="城市" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    expect(
      container.querySelector('.ant-pro-form-compact-filter-search-wrap-mode'),
    ).toBeTruthy();
    expect(
      container.querySelector('.ant-pro-form-compact-filter-tags-wrap-mode'),
    ).toBeTruthy();
    // wrap 模式无查看全部/滚动条
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
    expect(screen.queryByTestId('compact-filter-scrollbar')).toBeFalsy();
  });

  it('🪕 view-all panel tags are operable with unique testids and Esc closes', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ name: 'a', code: 'b', city: 'c' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.input name="city" label="城市" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-name');
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags',
    )!;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      value: 900,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      value: 300,
      configurable: true,
    });
    fireEvent(window, new Event('resize'));
    const viewAll = await screen.findByTestId('compact-filter-view-all');
    expect(viewAll.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(viewAll);
    const allPanel = await screen.findByTestId('compact-filter-all-panel');
    expect(viewAll.getAttribute('aria-expanded')).toBe('true');
    // 浮层内标签 testid 与主区不重复
    expect(screen.getAllByTestId('compact-filter-tag-name')).toHaveLength(1);
    expect(screen.getByTestId('compact-filter-tag-name-all')).toBeTruthy();
    // 浮层内删除
    fireEvent.click(screen.getByTestId('compact-filter-tag-close-code-all'));
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-tag-code')).toBeFalsy(),
    );
    expect(allPanel.textContent).not.toContain('编码: b');
    // Esc 关闭
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() =>
      expect(viewAll.getAttribute('aria-expanded')).toBe('false'),
    );
  });

  it('🪕 plain ProForm children, Group, nested name and defaultActiveFields edges', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter
        defaultActiveFields={['user.name', 'missing']}
        initialValues={{ user: { name: 'nested' } }}
        onFinish={onFinish}
      >
        <ProFormGroup>
          <ProFormText name={['user', 'name']} label="用户名" />
          <ProFormText name="plain" label="普通" />
        </ProFormGroup>
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-user.name');
    expect(tag.textContent).toContain('nested');
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-plain'));
    const input = document.querySelector(
      '.ant-pro-form-compact-filter-tag-input',
    )!;
    fireEvent.change(input, { target: { value: 'p' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ user: { name: 'nested' }, plain: 'p' }),
      ),
    );
  });

  it('🪕 defaultActiveFields empty array behaves as unset', async () => {
    render(
      <CompactFilter defaultActiveFields={[]} initialValues={{ name: 'a' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );
    expect(await screen.findByTestId('compact-filter-tag-name')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-tag-code')).toBeFalsy();
  });

  it('🪕 english locale texts', async () => {
    render(
      <ConfigProvider>
        <ProConfigProvider intl={enUSIntl}>
          <CompactFilter initialValues={{ enabled: true }}>
            <CompactFilter.switch name="enabled" label="Enabled" />
            <CompactFilter.input name="name" label="Name" />
          </CompactFilter>
        </ProConfigProvider>
      </ConfigProvider>,
    );
    expect(
      await screen.findByPlaceholderText('Click here to add filter conditions'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('compact-filter-tag-enabled').textContent,
    ).toContain('open');
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    expect(await screen.findByTestId('compact-filter-add-name')).toBeTruthy();
  });

  it('🪕 keyboard editing, aria attributes and hidden fields inert', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ name: 'a' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-name');
    expect(tag.getAttribute('tabindex')).toBe('0');
    expect(tag.getAttribute('role')).toBe('button');
    const tail = screen.getByPlaceholderText('点击此处添加筛选条件');
    expect(tail.getAttribute('aria-haspopup')).toBe('listbox');
    expect(tail.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(tail);
    await screen.findByTestId('compact-filter-add-panel');
    expect(tail.getAttribute('aria-expanded')).toBe('true');
    fireEvent.keyDown(document, { key: 'Escape' });
    // 键盘 Enter 编辑文本标签
    fireEvent.keyDown(tag, { key: 'Enter' });
    const input = await waitFor(() => {
      const el = container.querySelector(
        '.ant-pro-form-compact-filter-tag-input',
      );
      expect(el).toBeTruthy();
      return el!;
    });
    expect(input.getAttribute('aria-label')).toBe('名称');
    fireEvent.keyDown(input, { key: 'Escape' });
    // 隐藏挂载区 inert + aria-hidden
    const hidden = screen.getByTestId('compact-filter-hidden-fields');
    expect(hidden.getAttribute('aria-hidden')).toBe('true');
    expect((hidden as HTMLElement & { inert?: boolean }).inert).toBe(true);
  });

  it('🪕 autoFocusFirstInput focuses tail only; custom prefixCls outside detection', async () => {
    const { container } = render(
      <ConfigProvider prefixCls="custom">
        <CompactFilter autoFocusFirstInput initialValues={{ name: 'a' }}>
          <CompactFilter.input name="name" label="名称" />
          <CompactFilter.input name="code" label="编码" />
        </CompactFilter>
      </ConfigProvider>,
    );
    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    await waitFor(() => expect(document.activeElement).toBe(tail));
    fireEvent.click(tail);
    const panel = await screen.findByTestId('compact-filter-add-panel');
    expect(panel.closest('.custom-popover')).toBeTruthy();
    // 点击面板内不关闭（自定义前缀判定）
    fireEvent.mouseDown(panel);
    expect(screen.getByTestId('compact-filter-add-panel')).toBeTruthy();
    // 点击外部关闭
    fireEvent.mouseDown(document.body);
    await expectPanelClosed('compact-filter-add-panel');
    expect(container.querySelector('.custom-input-search')).toBeTruthy();
  });

  it('🪕 formRef submit and dateFormatter transform pipeline', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onFinish = vi.fn();
    render(
      <CompactFilter
        formRef={formRef}
        onFinish={onFinish}
        dateFormatter="YYYY/MM/DD"
        initialValues={{
          createdAt: [dayjs('2026-12-01'), dayjs('2026-12-03')],
        }}
      >
        <CompactFilter.dateRange name="createdAt" label="创建时间" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-createdAt');
    await act(async () => {
      formRef.current?.submit();
    });
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({
          createdAt: ['2026/12/01', '2026/12/03'],
        }),
      ),
    );
  });

  it('🪕 disabled toggled while panel open closes panel and blocks footer', async () => {
    const { rerender } = render(
      <CompactFilter>
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上' }}
          fieldProps={{ mode: 'multiple' }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-channel'));
    await screen.findByTestId('compact-filter-panel');
    rerender(
      <CompactFilter disabled>
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上' }}
          fieldProps={{ mode: 'multiple' }}
        />
      </CompactFilter>,
    );
    await expectPanelClosed('compact-filter-panel');
    const tail = screen.getByPlaceholderText(
      '点击此处添加筛选条件',
    ) as HTMLInputElement;
    expect(tail.disabled).toBe(true);
  });
  it('🪕 clear does not resurrect field initialValue on remount, reset restores it', async () => {
    const onFinish = vi.fn();
    const onReset = vi.fn();
    render(
      <CompactFilter
        onFinish={onFinish}
        onReset={onReset}
        submitter={{
          render: (props) => [
            <button key="r" type="button" onClick={() => props.reset()}>
              自定义重置
            </button>,
          ],
        }}
      >
        <CompactFilter.digit name="amount" label="金额" initialValue={10} />
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-amount');
    expect(tag.textContent).toContain('10');
    // 打开 generic 编辑面板（字段从隐藏区移到面板），再清除
    fireEvent.click(tag);
    await screen.findByTestId('compact-filter-panel');
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-amount')).toBeFalsy();
      expect(onReset).toHaveBeenCalledWith({});
    });
    // 后续搜索不应带回 amount: 10
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    expect(onFinish.mock.calls.at(-1)?.[0]?.amount).toBeUndefined();
    // 显式重置恢复字段 initialValue
    fireEvent.click(screen.getByText('自定义重置'));
    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-amount').textContent,
      ).toContain('10');
      expect(onReset).toHaveBeenLastCalledWith(
        expect.objectContaining({ amount: 10 }),
      );
    });
  });

  it('🪕 ArrowDown on tail input opens add panel and focuses first field', async () => {
    render(
      <CompactFilter>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-add');
    const tail = screen.getByPlaceholderText('点击此处添加筛选条件');
    fireEvent.focus(tail);
    fireEvent.keyDown(tail, { key: 'ArrowDown' });
    const item = await screen.findByTestId('compact-filter-add-status');
    await waitFor(() => expect(document.activeElement).toBe(item));
  });

  it('🪕 isKeyPressSubmit=false blocks tail Enter submit, submitter=false keeps it', async () => {
    const onFinish = vi.fn();
    const { rerender } = render(
      <CompactFilter isKeyPressSubmit={false} onFinish={onFinish}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-add');
    fireEvent.keyDown(screen.getByPlaceholderText('点击此处添加筛选条件'), {
      key: 'Enter',
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(onFinish).not.toHaveBeenCalled();
    // 搜索按钮仍可提交
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));

    rerender(
      <CompactFilter submitter={false} onFinish={onFinish}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
      </CompactFilter>,
    );
    await waitFor(() =>
      expect(document.querySelector('.ant-input-search-btn')).toBeFalsy(),
    );
    fireEvent.keyDown(screen.getByPlaceholderText('点击此处添加筛选条件'), {
      key: 'Enter',
    });
    // submitter={false} 时按文档回车仍可提交
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(2));
  });

  it('🪕 formRef updates after async request resolves', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onFinish = vi.fn();
    let resolveRequest: (value: Record<string, unknown>) => void = () => {};
    render(
      <CompactFilter
        formRef={formRef}
        onFinish={onFinish}
        request={() =>
          new Promise<Record<string, unknown>>((resolve) => {
            resolveRequest = resolve;
          })
        }
      >
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
      </CompactFilter>,
    );
    await act(async () => {
      resolveRequest({ status: 'open' });
    });
    await screen.findByTestId('compact-filter-tag-status');
    expect(typeof formRef.current?.submit).toBe('function');
    await act(async () => {
      formRef.current?.submit();
    });
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'open' }),
      ),
    );
  });

  it('🪕 loading delay object is preserved on search button', async () => {
    render(
      <CompactFilter loading={{ delay: 300 }}>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-add');
    const btn = document.querySelector('.ant-input-search-btn')!;
    expect(btn.className).not.toContain('ant-btn-loading');
    await waitFor(() => expect(btn.className).toContain('ant-btn-loading'), {
      timeout: 2000,
    });
  });

  it('🪕 deleting/clearing field with transform does not throw on empty value', async () => {
    const onValuesChange = vi.fn();
    const onReset = vi.fn();
    render(
      <CompactFilter
        initialValues={{ ids: ['a'] }}
        onValuesChange={onValuesChange}
        onReset={onReset}
      >
        <CompactFilter.select
          name="ids"
          label="编号"
          mode="multiple"
          valueEnum={{ a: 'A', b: 'B' }}
          transform={(value: string[]) => ({ ids: value.join(',') })}
        />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-ids');
    fireEvent.click(screen.getByTestId('compact-filter-tag-close-ids'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-ids')).toBeFalsy();
      expect(onValuesChange).toHaveBeenCalled();
    });
    // 重新添加并选择，再清除全部，同样不应抛错
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-ids'));
    await screen.findByTestId('compact-filter-panel');
    fireEvent.click(screen.getByTestId('compact-filter-option-ids-b'));
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await screen.findByTestId('compact-filter-tag-ids');
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => expect(onReset).toHaveBeenCalledWith({}));
  });

  it('🪕 Enter on tag opens editor without submitting form', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter initialValues={{ status: 'open' }} onFinish={onFinish}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-status');
    fireEvent.keyDown(tag, { key: 'Enter' });
    await screen.findByTestId('compact-filter-panel');
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('🪕 select top-level mode=multiple renders checkbox panel', async () => {
    render(
      <CompactFilter>
        <CompactFilter.select
          name="status"
          label="状态"
          mode="multiple"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-status'));
    await screen.findByTestId('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-select-all')).toBeTruthy();
    expect(screen.getByTestId('compact-filter-confirm')).toBeTruthy();
  });

  it('🪕 dateMonth schema field opens generic picker panel, not inline text', async () => {
    render(
      <BetaSchemaForm
        layoutType="CompactFilter"
        columns={[
          { title: '月份', dataIndex: 'month', valueType: 'dateMonth' },
        ]}
      />,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-month'));
    const panel = await screen.findByTestId('compact-filter-panel');
    expect(panel.querySelector('.ant-picker')).toBeTruthy();
    expect(
      document.querySelector('.ant-pro-form-compact-filter-tag-input'),
    ).toBeFalsy();
  });

  it('🪕 formItemProps.initialValue does not resurrect after clear, reset restores it', async () => {
    const onFinish = vi.fn();
    const onReset = vi.fn();
    render(
      <CompactFilter
        onFinish={onFinish}
        onReset={onReset}
        submitter={{
          render: (props) => [
            <button key="r" type="button" onClick={() => props.reset()}>
              自定义重置
            </button>,
          ],
        }}
      >
        <CompactFilter.digit
          name="amount"
          label="金额"
          formItemProps={{ initialValue: 10 }}
        />
      </CompactFilter>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-amount');
    fireEvent.click(tag);
    await screen.findByTestId('compact-filter-panel');
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => expect(onReset).toHaveBeenCalledWith({}));
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    expect(onFinish.mock.calls.at(-1)?.[0]?.amount).toBeUndefined();
    fireEvent.click(screen.getByText('自定义重置'));
    await waitFor(() =>
      expect(onReset).toHaveBeenLastCalledWith(
        expect.objectContaining({ amount: 10 }),
      ),
    );
  });

  it('🪕 external formRef.resetFields restores field initialValue', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.digit name="amount" label="金额" initialValue={10} />
        <CompactFilter.input name="name" label="名称" initialValue="a" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-amount');
    act(() => {
      formRef.current?.setFieldsValue({ amount: 99, name: 'b' });
    });
    act(() => {
      formRef.current?.resetFields();
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(10);
    expect(formRef.current?.getFieldValue('name')).toBe('a');
    // 部分重置只恢复指定字段
    act(() => {
      formRef.current?.setFieldsValue({ amount: 99, name: 'b' });
    });
    act(() => {
      formRef.current?.resetFields(['amount']);
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(10);
    expect(formRef.current?.getFieldValue('name')).toBe('b');
    // 指定字段重置只恢复该字段 untouched，其余字段 touched 保留
    expect(formRef.current?.isFieldTouched('amount')).toBe(false);
    expect(formRef.current?.isFieldTouched('name')).toBe(true);
  });

  it('🪕 ArrowDown focuses first field of its own instance when two panels open', async () => {
    render(
      <>
        <CompactFilter>
          <CompactFilter.select
            name="statusA"
            label="状态A"
            valueEnum={{ open: '待处理' }}
          />
        </CompactFilter>
        <CompactFilter>
          <CompactFilter.select
            name="statusB"
            label="状态B"
            valueEnum={{ open: '待处理' }}
          />
        </CompactFilter>
      </>,
    );
    const tails = await screen.findAllByPlaceholderText('点击此处添加筛选条件');
    // 先打开 A 的添加面板（不关闭），再在 B 按 ArrowDown
    fireEvent.click(tails[0]);
    await screen.findByTestId('compact-filter-add-statusA');
    fireEvent.focus(tails[1]);
    fireEvent.keyDown(tails[1], { key: 'ArrowDown' });
    const itemB = await screen.findByTestId('compact-filter-add-statusB');
    await waitFor(() => expect(document.activeElement).toBe(itemB));
  });

  it('🪕 reset onReset deep-merges nested field initialValues and applies transform', async () => {
    const onReset = vi.fn();
    render(
      <CompactFilter
        onReset={onReset}
        submitter={{
          render: (props) => [
            <button key="r" type="button" onClick={() => props.reset()}>
              自定义重置
            </button>,
          ],
        }}
      >
        <CompactFilter.input
          name={['user', 'first']}
          label="名"
          initialValue="A"
        />
        <CompactFilter.input
          name={['user', 'last']}
          label="姓"
          initialValue="B"
        />
        <CompactFilter.select
          name="status"
          label="状态"
          initialValue="open"
          valueEnum={{ open: '待处理' }}
          transform={(value: unknown) => ({ statusCode: value })}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-status');
    fireEvent.click(screen.getByText('自定义重置'));
    await waitFor(() => expect(onReset).toHaveBeenCalled());
    expect(onReset.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({
        user: { first: 'A', last: 'B' },
        statusCode: 'open',
      }),
    );
    expect(onReset.mock.calls.at(-1)?.[0]?.status).toBeUndefined();
  });

  it('🪕 IME composition Enter does not commit inline edit', async () => {
    render(
      <CompactFilter>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const input = document.querySelector(
      '.ant-pro-form-compact-filter-tag-input',
    ) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '中文' } });
    // 输入法确认候选的 Enter（isComposing / keyCode 229）不应提交标签
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(
      document.querySelector('.ant-pro-form-compact-filter-tag-input'),
    ).toBeTruthy();
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(
      document.querySelector('.ant-pro-form-compact-filter-tag-input'),
    ).toBeTruthy();
    // 普通 Enter 正常提交
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() =>
      expect(
        document.querySelector('.ant-pro-form-compact-filter-tag-input'),
      ).toBeFalsy(),
    );
    expect(screen.getByTestId('compact-filter-tag-name').textContent).toContain(
      '中文',
    );
  });

  it('🪕 explicit formItemProps.initialValue null overrides top-level on reset', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.digit
          name="amount"
          label="金额"
          initialValue={10}
          formItemProps={{ initialValue: null }}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-add');
    act(() => {
      formRef.current?.setFieldsValue({ amount: 99 });
    });
    act(() => {
      formRef.current?.resetFields();
    });
    expect(formRef.current?.getFieldValue('amount')).toBeNull();
  });

  it('🪕 resetFields([]) resets nothing and reset keeps untouched', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.digit name="amount" label="金额" initialValue={10} />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-amount');
    act(() => {
      formRef.current?.setFieldsValue({ amount: 99 });
    });
    act(() => {
      formRef.current?.resetFields([]);
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(99);
    act(() => {
      formRef.current?.resetFields();
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(10);
    expect(formRef.current?.isFieldsTouched()).toBe(false);
  });

  it('🪕 reset does not overwrite request-provided value with field initialValue', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} request={async () => ({ amount: 20 })}>
        <CompactFilter.digit name="amount" label="金额" initialValue={10} />
      </CompactFilter>,
    );
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('amount')).toBe(20),
    );
    act(() => {
      formRef.current?.setFieldsValue({ amount: 99 });
    });
    act(() => {
      formRef.current?.resetFields();
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(20);
  });

  it('🪕 unmount removes resetFields patch so reused form instance gets new owner', async () => {
    let externalForm: ReturnType<typeof Form.useForm>[0] | undefined;
    const Harness = ({ initial }: { initial: number | null }) => {
      const [form] = Form.useForm();
      externalForm = form;
      if (initial === null) return null;
      return (
        <CompactFilter form={form}>
          <CompactFilter.digit
            name="amount"
            label="金额"
            initialValue={initial}
          />
        </CompactFilter>
      );
    };
    const { rerender } = render(<Harness initial={10} />);
    await screen.findByTestId('compact-filter-tag-amount');
    // 卸载 A（form 实例保留），再用同一实例挂 B（初值 20）
    rerender(<Harness initial={null} />);
    rerender(<Harness initial={20} />);
    await screen.findByTestId('compact-filter-tag-amount');
    act(() => {
      externalForm?.setFieldsValue({ amount: 99 });
    });
    act(() => {
      externalForm?.resetFields();
    });
    expect(externalForm?.getFieldValue('amount')).toBe(20);
  });

  it('🪕 parent-path resetFields restores nested field initialValue', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.input
          name={['user', 'name']}
          label="姓名"
          initialValue="A"
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-user.name');
    act(() => {
      formRef.current?.setFieldsValue({ user: { name: 'B' } });
    });
    act(() => {
      formRef.current?.resetFields(['user']);
    });
    expect(formRef.current?.getFieldValue(['user', 'name'])).toBe('A');
  });

  it('🪕 external resetFields while panel open invalidates cancel snapshot', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} initialValues={{ amount: 5 }}>
        <CompactFilter.digit name="amount" label="金额" />
      </CompactFilter>,
    );
    // 打开面板前先改值：快照为 10、重置目标为 5，两者不同才能
    // 区分「取消写回旧快照」的错误路径（写回时会得到 10）
    act(() => {
      formRef.current?.setFieldsValue({ amount: 10 });
    });
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const input = panel.querySelector('input')!;
    fireEvent.change(input, { target: { value: '77' } });
    fireEvent.blur(input);
    // 面板打开期间外部重置回 initialValues，取消不能把快照旧值写回
    act(() => {
      formRef.current?.resetFields();
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(5);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-amount').textContent,
      ).toContain('5'),
    );
    expect(formRef.current?.getFieldValue('amount')).toBe(5);
  });

  it('🪕 external resetFields while panel open updates cancel baseline', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} initialValues={{ amount: 5 }}>
        <CompactFilter.digit name="amount" label="金额" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    await screen.findByTestId('compact-filter-panel');
    // 面板打开期间外部重置，面板保留；重置后再编辑，取消应回滚到
    // 重置后的值（取消基线更新），而不是保留编辑值
    act(() => {
      formRef.current?.resetFields();
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(5);
    // 重置后字段控件可能重挂载，重新取面板内 input 再编辑
    const inputAfterReset = screen
      .getByTestId('compact-filter-panel')
      .querySelector('input')!;
    fireEvent.change(inputAfterReset, { target: { value: '88' } });
    fireEvent.blur(inputAfterReset);
    expect(formRef.current?.getFieldValue('amount')).toBe(88);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('amount')).toBe(5),
    );
  });

  it('🪕 resetFields with empty or unrelated nameList keeps editing snapshot', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} initialValues={{ amount: 5, name: 'a' }}>
        <CompactFilter.digit name="amount" label="金额" />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    act(() => {
      formRef.current?.setFieldsValue({ amount: 10 });
    });
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const input = panel.querySelector('input')!;
    fireEvent.change(input, { target: { value: '77' } });
    fireEvent.blur(input);
    // 空列表不重置任何字段、只重置其他字段，都不应误伤当前编辑字段：
    // 快照仍为打开面板时的 10，取消回滚到 10
    act(() => {
      formRef.current?.resetFields([]);
    });
    act(() => {
      formRef.current?.resetFields(['name']);
    });
    expect(formRef.current?.getFieldValue('amount')).toBe(77);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('amount')).toBe(10),
    );
  });

  it('🪕 keyboard Enter/Space on tag close button deletes instead of opening editor', async () => {
    render(
      <CompactFilter initialValues={{ name: 'x' }}>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    const closeBtn = await screen.findByTestId('compact-filter-tag-close-name');
    closeBtn.focus();
    fireEvent.keyDown(closeBtn, { key: 'Enter' });
    // 浏览器中 Enter 的默认激活会触发 click；jsdom 不模拟，手动补发
    fireEvent.click(closeBtn);
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy(),
    );
    expect(screen.queryByTestId('compact-filter-panel')).toBeFalsy();
  });

  it('🪕 IME keyCode 229 tail Enter does not submit via onSearch', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish} isKeyPressSubmit={false}>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: '中文' } });
    // compositionend 后 isComposing=false、keyCode=229 的确认 Enter：
    // antd Input.Search 仍会随后调用 onSearch，不能变成提交
    fireEvent.keyDown(tail, { key: 'Enter', keyCode: 229 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(onFinish).not.toHaveBeenCalled();
    expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
  });

  it('🪕 custom textRange valueType works in range panel (string range)', async () => {
    // 订单号/注册号等非纯数字编号的范围筛选：自定义 valueType 名带 Range
    // 即被推断为范围面板，值 [string, string]，标签显示 A100 - A200。
    // 编辑器与 valueTypeMap 复用 demos 里的示例，测试覆盖的是示例本身的实现
    const onFinish = vi.fn();
    const onReset = vi.fn();
    render(
      <ProConfigProvider valueTypeMap={textRangeValueTypeMap}>
        <BetaSchemaForm
          layoutType="CompactFilter"
          onFinish={onFinish}
          onReset={onReset}
          columns={[
            { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
            { title: '商品名称', dataIndex: 'name', valueType: 'text' },
          ]}
        />
      </ProConfigProvider>,
    );
    // 添加订单号条件，进范围面板填两端（故意填反，失焦字典序交换）
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-orderNo'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const inputs = panel.querySelectorAll('input');
    expect(inputs.length).toBe(2);
    // 两个输入框之间以 ~ 分隔，与文档描述一致
    expect(panel.textContent).toContain('~');
    fireEvent.change(inputs[0], { target: { value: 'A200' } });
    fireEvent.change(inputs[1], { target: { value: 'A100' } });
    fireEvent.blur(inputs[1]);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-orderNo').textContent,
      ).toContain('A100 - A200'),
    );
    // 提交值为 [string, string]
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ orderNo: ['A100', 'A200'] }),
      ),
    );
    // 只有首值（>=）：清空尾值，标签带方向「≥ A100」
    fireEvent.click(screen.getByTestId('compact-filter-tag-orderNo'));
    const panel2 = await screen.findByTestId('compact-filter-panel');
    const inputs2 = panel2.querySelectorAll('input');
    fireEvent.change(inputs2[1], { target: { value: '' } });
    fireEvent.blur(inputs2[1]);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-orderNo').textContent,
      ).toContain('≥ A100'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenLastCalledWith(
        expect.objectContaining({ orderNo: ['A100', undefined] }),
      ),
    );
    // 只有尾值（<=）：清空首值、填尾值，标签「≤ A200」
    fireEvent.click(screen.getByTestId('compact-filter-tag-orderNo'));
    const panel3 = await screen.findByTestId('compact-filter-panel');
    const inputs3 = panel3.querySelectorAll('input');
    fireEvent.change(inputs3[0], { target: { value: '' } });
    fireEvent.change(inputs3[1], { target: { value: 'A200' } });
    fireEvent.blur(inputs3[1]);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-orderNo').textContent,
      ).toContain('≤ A200'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenLastCalledWith(
        expect.objectContaining({ orderNo: [undefined, 'A200'] }),
      ),
    );
    // 清除所有条件
    fireEvent.click(
      document.querySelector('.ant-input-clear-icon') as HTMLElement,
    );
    await waitFor(() => expect(onReset).toHaveBeenCalledWith({}));
    expect(screen.queryByTestId('compact-filter-tag-orderNo')).toBeFalsy();
  });

  it('🪕 custom textRange end-only (<=) passes params in ProTable compact search', async () => {
    const request = vi.fn(async () => ({
      data: [{ id: 1, orderNo: 'A100' }],
      total: 1,
      success: true,
    }));
    const { container } = render(
      <ProConfigProvider valueTypeMap={textRangeValueTypeMap}>
        <ProTable
          rowKey="id"
          search={{ filterType: 'compact' }}
          pagination={false}
          request={request}
          columns={[
            { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
          ]}
        />
      </ProConfigProvider>,
    );
    await waitFor(() => expect(request).toHaveBeenCalled());
    // 表格单元格 orderNo 是字符串 'A100'，render 原样显示
    await waitFor(() =>
      expect(container.querySelector('td')?.textContent).toContain('A100'),
    );
    // 只填尾值（<= A200）
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-orderNo'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const inputs = panel.querySelectorAll('input');
    expect(inputs.length).toBe(2);
    fireEvent.change(inputs[1], { target: { value: 'A200' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-orderNo').textContent,
      ).toContain('≤ A200'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(request).toHaveBeenLastCalledWith(
        expect.objectContaining({ orderNo: [undefined, 'A200'] }),
        expect.anything(),
        expect.anything(),
      ),
    );
  });

  it('🪕 textRange editor does not swap while focus moves inside editor', async () => {
    // 已有 ['A100','A200']，先把首端改成 B100 再切到尾端：
    // 内部切换若交换会变成 ['A200','B100']，首端编辑被旧尾端顶掉
    const onFinish = vi.fn();
    render(
      <ProConfigProvider valueTypeMap={textRangeValueTypeMap}>
        <BetaSchemaForm
          layoutType="CompactFilter"
          initialValues={{ orderNo: ['A100', 'A200'] }}
          onFinish={onFinish}
          columns={[
            { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
          ]}
        />
      </ProConfigProvider>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-tag-orderNo'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const inputs = panel.querySelectorAll('input');
    expect(inputs.length).toBe(2);
    expect((inputs[0] as HTMLInputElement).value).toBe('A100');
    expect((inputs[1] as HTMLInputElement).value).toBe('A200');
    // 改首端 B100，焦点切到尾端（blur 的 relatedTarget 是尾端 input）：
    // 端点保持不变，不交换
    fireEvent.focus(inputs[0]);
    fireEvent.change(inputs[0], { target: { value: 'B100' } });
    fireEvent.blur(inputs[0], { relatedTarget: inputs[1] });
    fireEvent.focus(inputs[1]);
    expect((inputs[0] as HTMLInputElement).value).toBe('B100');
    expect((inputs[1] as HTMLInputElement).value).toBe('A200');
    // 改尾端 B200，离开编辑器（blur 到确定按钮）后提交
    fireEvent.change(inputs[1], { target: { value: 'B200' } });
    fireEvent.blur(inputs[1], {
      relatedTarget: screen.getByTestId('compact-filter-confirm'),
    });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-orderNo').textContent,
      ).toContain('B100 - B200'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ orderNo: ['B100', 'B200'] }),
      ),
    );
  });

  it('🪕 textRange editor clears value when both ends are emptied', async () => {
    // 两端都清空：示例把值归一为 undefined（提交时被省略），
    // 而不是留下 [undefined, undefined]（它不是 nil，会被当作有效范围提交）
    const onFinish = vi.fn();
    render(
      <ProConfigProvider valueTypeMap={textRangeValueTypeMap}>
        <BetaSchemaForm
          layoutType="CompactFilter"
          initialValues={{ orderNo: ['A100', 'A200'] }}
          onFinish={onFinish}
          columns={[
            { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
          ]}
        />
      </ProConfigProvider>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-tag-orderNo'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const inputs = panel.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: '' } });
    fireEvent.change(inputs[1], { target: { value: '' } });
    fireEvent.blur(inputs[1], {
      relatedTarget: screen.getByTestId('compact-filter-confirm'),
    });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    const values = onFinish.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(values.orderNo).toBeUndefined();
  });

  it('🪕 textRange editor clears emptied range before an Enter submit', async () => {
    // QueryFilter 里按 Enter 直接提交，输入框不会失焦：双空归一要在值变化时
    // 就做完，不能等失焦，否则 onFinish 收到 [undefined, undefined] 而不是省略
    const onFinish = vi.fn();
    const { container } = render(
      <ProConfigProvider valueTypeMap={textRangeValueTypeMap}>
        <BetaSchemaForm
          layoutType="QueryFilter"
          initialValues={{ orderNo: ['A100', 'A200'] }}
          onFinish={onFinish}
          columns={[
            { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
          ]}
        />
      </ProConfigProvider>,
    );
    // QueryFilter 自带一个空 input，按编辑器容器取，避免依赖 placeholder 文案
    const inputs = container.querySelectorAll('.ant-space-compact input');
    expect(inputs.length).toBe(2);
    expect((inputs[0] as HTMLInputElement).value).toBe('A100');
    expect((inputs[1] as HTMLInputElement).value).toBe('A200');
    fireEvent.change(inputs[0], { target: { value: '' } });
    fireEvent.change(inputs[1], { target: { value: '' } });
    // 不触发 blur，直接回车提交
    fireEvent.keyDown(inputs[1], { key: 'Enter' });
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    const values = onFinish.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(values.orderNo).toBeUndefined();
  });

  it('🪕 digitRange tag direction uses raw endpoints, not formatted text', async () => {
    // [0,10] 且 valueEnum 把 0 的文案设为 ''：首端有值只是文案为空，
    // 标签应为双边范围，不能误报单边 ≤；真正的单边仍保留方向
    render(
      <CompactFilter
        initialValues={{
          price: [0, 10],
          maxPrice: [undefined, 10],
          minPrice: [0, undefined],
          // 单边且唯一端点文案为空：标签不能只剩孤立的 ≥ / ≤
          minEmpty: [0, undefined],
          maxEmpty: [undefined, 0],
        }}
      >
        <CompactFilter.digitRange
          name="price"
          label="价格"
          valueEnum={{ 0: { text: '' } }}
        />
        <CompactFilter.digitRange name="maxPrice" label="最高价" />
        <CompactFilter.digitRange name="minPrice" label="最低价" />
        <CompactFilter.digitRange
          name="minEmpty"
          label="最低价空文案"
          valueEnum={{ 0: { text: '' } }}
        />
        <CompactFilter.digitRange
          name="maxEmpty"
          label="最高价空文案"
          valueEnum={{ 0: { text: '' } }}
        />
      </CompactFilter>,
    );
    const priceTag = await screen.findByTestId('compact-filter-tag-price');
    expect(priceTag.textContent).not.toContain('≤');
    expect(priceTag.textContent).not.toContain('≥');
    expect(priceTag.textContent).toContain('- 10');
    expect(
      (await screen.findByTestId('compact-filter-tag-maxPrice')).textContent,
    ).toContain('≤ 10');
    expect(
      (await screen.findByTestId('compact-filter-tag-minPrice')).textContent,
    ).toContain('≥ 0');
    const minEmptyTag = await screen.findByTestId(
      'compact-filter-tag-minEmpty',
    );
    expect(minEmptyTag.textContent).not.toContain('≥');
    const maxEmptyTag = await screen.findByTestId(
      'compact-filter-tag-maxEmpty',
    );
    expect(maxEmptyTag.textContent).not.toContain('≤');
  });

  it('🪕 digitRange single-element array keeps start direction', async () => {
    // 原生编辑器从空数组只填首端产生 [10] 而非 [10, undefined]，
    // 标签应与后者一致显示 ≥ 10
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.digitRange name="price" label="价格" />
      </CompactFilter>,
    );
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-price'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const inputs = panel.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: '10' } });
    fireEvent.blur(inputs[0]);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() =>
      expect(
        screen.getByTestId('compact-filter-tag-price').textContent,
      ).toContain('≥ 10'),
    );
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ price: [10] }),
      ),
    );
  });

  it('🪕 range tag has no bare separator when both endpoint texts are empty', async () => {
    // 双边端点都有值但 valueEnum 把两端的文案都设为 ''：没有任何可见文案，
    // 标签不能只剩孤立的分隔符；只有一侧文案为空时仍按位置拼接，
    // 保持范围形态不塌缩成单边
    render(
      <CompactFilter
        initialValues={{
          bothEmpty: [0, 0],
          startEmpty: [0, 10],
          endEmpty: [5, 0],
        }}
      >
        <CompactFilter.digitRange
          name="bothEmpty"
          label="价格"
          valueEnum={{ 0: { text: '' } }}
        />
        <CompactFilter.digitRange
          name="startEmpty"
          label="最低价"
          valueEnum={{ 0: { text: '' } }}
        />
        <CompactFilter.digitRange
          name="endEmpty"
          label="最高价"
          valueEnum={{ 0: { text: '' } }}
        />
      </CompactFilter>,
    );
    const bothEmptyTag = await screen.findByTestId(
      'compact-filter-tag-bothEmpty',
    );
    expect(bothEmptyTag.textContent).not.toContain('-');
    expect(bothEmptyTag.textContent).not.toContain('≥');
    expect(bothEmptyTag.textContent).not.toContain('≤');
    expect(bothEmptyTag.textContent?.trim()).toBe('价格:');
    expect(
      (await screen.findByTestId('compact-filter-tag-startEmpty')).textContent,
    ).toContain('- 10');
    expect(
      (await screen.findByTestId('compact-filter-tag-endEmpty')).textContent,
    ).toContain('5 -');
  });
});
