import {
  BetaSchemaForm,
  CompactFilter,
  ProConfigProvider,
  ProForm,
  ProFormDatePicker,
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
import { ConfigProvider, DatePicker, Drawer, Form, Modal } from 'antd';
import enUS from 'antd/locale/en_US';
import zhCN from 'antd/locale/zh_CN';
import dayjs from 'dayjs';
import zhCNDayjs from 'dayjs/locale/zh-cn';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { textRangeValueTypeMap } from '../../demos/form/query-filter/compact-filter-text-range';
import type { ProFormInstance } from '../../src/form';
import { compareDateByUnit } from '../../src/form/layouts/CompactFilter/builtinRange';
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
  // 「面板节点还在 DOM 里」不能说明面板没关：关闭动画期间节点仍在。
  // 判断仍打开要看 popover 没有进入 hidden / leave 状态
  const expectPanelOpen = async (testId: string) => {
    await waitFor(() => {
      const live = screen.getAllByTestId(testId).filter((panel) => {
        const popoverClass =
          panel.closest('.ant-popover, .custom-popover')?.className ?? '';
        return (
          !popoverClass.includes('-popover-hidden') &&
          !popoverClass.includes('-leave')
        );
      });
      expect(live.length).toBeGreaterThan(0);
    });
  };

  it('🪕 search button is an antd default button and becomes a text button for borderless variants', async () => {
    const { renderToString } = await import('react-dom/server');
    const searchButtonClass = (
      props: {
        variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
      } = {},
      configProps: React.ComponentProps<typeof ConfigProvider> = {},
    ) => {
      const view = render(
        <ConfigProvider {...configProps}>
          <CompactFilter {...props}>
            <CompactFilter.input name="name" label="名称" />
          </CompactFilter>
        </ConfigProvider>,
      );
      const className = view.container.querySelector(
        '.ant-input-search-btn',
      )!.className;
      view.unmount();
      return className;
    };
    // 筛选不是页面最主要的动作：不用 Input.Search 默认的主色实心按钮
    const defaultClass = searchButtonClass();
    expect(defaultClass).toContain('ant-btn-color-default');
    expect(defaultClass).toContain('ant-btn-variant-outlined');
    const outlinedClass = searchButtonClass({ variant: 'outlined' });
    expect(outlinedClass).toContain('ant-btn-color-default');
    expect(outlinedClass).toContain('ant-btn-variant-outlined');
    // ConfigProvider.button 全局主色实心不应覆盖筛选搜索按钮
    const withPrimaryBtnCtx = searchButtonClass(
      {},
      { button: { color: 'primary', variant: 'solid' } },
    );
    expect(withPrimaryBtnCtx).toContain('ant-btn-color-default');
    expect(withPrimaryBtnCtx).toContain('ant-btn-variant-outlined');
    // 无边框类输入框旁不放描边按钮（props / ConfigProvider 全局与组件级均生效）
    for (const variant of ['borderless', 'filled', 'underlined'] as const) {
      const propClass = searchButtonClass({ variant });
      expect(propClass).toContain('ant-btn-color-default');
      expect(propClass).toContain('ant-btn-variant-text');
      const ctxClass = searchButtonClass({}, { variant });
      expect(ctxClass).toContain('ant-btn-color-default');
      expect(ctxClass).toContain('ant-btn-variant-text');
    }
    expect(
      searchButtonClass({}, { inputSearch: { variant: 'filled' } }),
    ).toContain('ant-btn-variant-text');
    expect(searchButtonClass({}, { input: { variant: 'filled' } })).toContain(
      'ant-btn-variant-text',
    );
    // aria-label / title 直接挂在 Button 上，SSR 输出即包含
    const ssrHtml = renderToString(
      <CompactFilter searchText="执行筛选">
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    expect(ssrHtml).toContain('aria-label="执行筛选"');
    expect(ssrHtml).toContain('title="执行筛选"');
  });

  it('🪕 respects ConfigProvider componentSize and adds disabled/readonly tag classes', async () => {
    const { container, rerender } = render(
      <ConfigProvider componentSize="large">
        <CompactFilter initialValues={{ name: 'a' }} disabled>
          <CompactFilter.input name="name" label="名称" />
        </CompactFilter>
      </ConfigProvider>,
    );
    const tag = await screen.findByTestId('compact-filter-tag-name');
    expect(
      container.querySelector('.ant-pro-form-compact-filter-large'),
    ).toBeTruthy();
    expect(container.querySelector('.ant-input-affix-wrapper-lg')).toBeTruthy();
    expect(tag.className).toContain('ant-pro-form-compact-filter-tag-disabled');
    expect(tag.className).not.toContain(
      'ant-pro-form-compact-filter-tag-readonly',
    );
    rerender(
      <ConfigProvider componentSize="small">
        <CompactFilter initialValues={{ name: 'a' }} readonly>
          <CompactFilter.input name="name" label="名称" />
        </CompactFilter>
      </ConfigProvider>,
    );
    const readonlyTag = await screen.findByTestId('compact-filter-tag-name');
    expect(
      container.querySelector('.ant-pro-form-compact-filter-small'),
    ).toBeTruthy();
    expect(container.querySelector('.ant-input-affix-wrapper-sm')).toBeTruthy();
    expect(readonlyTag.className).toContain(
      'ant-pro-form-compact-filter-tag-readonly',
    );
  });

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
    // 搜索按钮是带搜索 icon 的 antd 默认（描边）按钮，
    // 不是 Input.Search 默认的主色实心按钮
    expect(searchBtn.className).toContain('ant-btn-color-default');
    expect(searchBtn.className).toContain('ant-btn-variant-outlined');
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

    // 选文本字段后不在标签区插空标签，在尾部主输入框左侧显示「字段名:」前缀，回车提交到标签
    expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    expect(screen.getByTestId('compact-filter-pending-name').textContent).toBe(
      '名称:',
    );
    const input = await screen.findByPlaceholderText('请输入名称');
    fireEvent.change(input, { target: { value: 'hello' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-name').textContent,
      ).toContain('hello');
    });
    expect(screen.queryByTestId('compact-filter-pending-name')).toBeFalsy();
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

  it('🪕 text field add uses tail prefix with Backspace/click guard and edit uses popover', async () => {
    render(
      <CompactFilter initialValues={{ code: 'C01' }}>
        <CompactFilter.input
          name="name"
          label="商品名称"
          fieldProps={{ placeholder: '请输入商品名称' }}
        />
        <CompactFilter.input name="code" label="编码" />
      </CompactFilter>,
    );

    await screen.findByTestId('compact-filter-tag-code');
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));

    // 新增文本字段不插空标签，尾部展示前缀并聚焦主输入框
    expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    const pendingProp = screen.getByTestId('compact-filter-pending-name');
    expect(pendingProp.textContent).toBe('商品名称:');
    const input = await screen.findByPlaceholderText('请输入商品名称');
    expect(document.activeElement).toBe(input);

    // 点击尾部前缀或输入框不弹添加列表、保持聚焦
    const notPrevented = fireEvent.mouseDown(pendingProp);
    expect(notPrevented).toBe(false);
    fireEvent.click(input);
    await expectPanelClosed('compact-filter-add-panel');
    expect(document.activeElement).toBe(input);

    // 尾部输入回车生成正式标签
    fireEvent.change(input, { target: { value: '耳机' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-name').textContent,
      ).toContain('耳机');
    });
    expect(screen.queryByTestId('compact-filter-pending-name')).toBeFalsy();

    // 点击已有文本标签弹出轻量编辑面板（标准 Input + 确定/取消），不内嵌 tag 输入框
    fireEvent.click(screen.getByTestId('compact-filter-tag-name'));
    const editInput = (await screen.findByTestId(
      'compact-filter-text-edit-input',
    )) as HTMLInputElement;
    expect(editInput.value).toBe('耳机');
    fireEvent.change(editInput, { target: { value: '降噪耳机' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-name').textContent,
      ).toContain('降噪耳机');
    });

    // 空尾部按 Backspace：先退掉前一个可删标签；有前缀时先退掉前缀不删标签
    const tailInput = screen.getByPlaceholderText('点击此处添加筛选条件');
    fireEvent.keyDown(tailInput, { key: 'Backspace' });
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    });
    // 再次选「商品名称」进入前缀态，按一次 Backspace 只退前缀，保留已有 code 标签
    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    expect(screen.getByTestId('compact-filter-pending-name')).toBeTruthy();
    fireEvent.keyDown(screen.getByPlaceholderText('请输入商品名称'), {
      key: 'Backspace',
    });
    expect(screen.queryByTestId('compact-filter-pending-name')).toBeFalsy();
    expect(screen.getByTestId('compact-filter-tag-code')).toBeTruthy();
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
    const codeInput = await screen.findByPlaceholderText('请输入编码');
    fireEvent.change(codeInput, { target: { value: 'C1' } });
    fireEvent.keyDown(codeInput, { key: 'Enter' });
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
    const input = container.querySelector('.ant-input-search input.ant-input')!;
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

  it('🪕 range panel confirm on newly added empty field removes it and notifies', async () => {
    const onChange = vi.fn();
    const onOk = vi.fn();
    render(
      <CompactFilter>
        <CompactFilter.dateRange
          name="createdAt"
          label="创建时间"
          fieldProps={{ onChange, onOk }}
        />
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-createdAt'));
    expect(await screen.findByTestId('compact-filter-panel')).toBeTruthy();
    // 表单值与草稿都为空时不按「未修改」去重：仍走清空分支移除新增字段并通知回调
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-tag-createdAt')).toBeFalsy();
    });
    await expectPanelClosed('compact-filter-panel');
    // 日期范围空值按既有契约通知：onChange(null, ['', ''])、onOk([null, null])
    expect(onChange).toHaveBeenCalledWith(null, ['', '']);
    expect(onOk).toHaveBeenCalledWith([null, null]);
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

  it('🪕 default overflow=scroll shows view-all icon when overflowing and lists all tags', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ name: 'a', code: 'b', city: 'c' }}>
        <CompactFilter.input name="name" label="名称" />
        <CompactFilter.input name="code" label="编码" />
        <CompactFilter.input name="city" label="城市" />
      </CompactFilter>,
    );

    await screen.findByTestId('compact-filter-tag-name');
    expect(
      container.querySelector('.ant-pro-form-compact-filter-tags-scroll'),
    ).toBeTruthy();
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

  it('🪕 overflowing tags scroll to tail and overlay scrollbar thumb drags scrollLeft', async () => {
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
    await waitFor(() => {
      expect(scrollLeft).toBe(900);
    });
    const scrollbar = await screen.findByTestId('compact-filter-scrollbar');
    const thumb = screen.getByTestId('compact-filter-scrollbar-thumb');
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
    // 文本字段尾部前缀输入
    onValuesChange.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const input = await screen.findByPlaceholderText('请输入名称');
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
    expect(screen.queryByTestId('compact-filter-panel')).toBeFalsy();
    expect(screen.queryByTestId('compact-filter-text-edit-input')).toBeFalsy();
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
    const input = await screen.findByPlaceholderText('请输入编码');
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
    render(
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
    expect(screen.getByTestId('compact-filter-tag-code')).toBeTruthy();
    expect(screen.getByTestId('compact-filter-tag-city')).toBeTruthy();
    expect(
      container.querySelector('.ant-pro-form-compact-filter-search-wrap-mode'),
    ).toBeTruthy();
    expect(
      container.querySelector('.ant-pro-form-compact-filter-tags-wrap-mode'),
    ).toBeTruthy();
    // wrap 模式无查看全部与滚动条；有条件时给行末固定清除按钮预留内边距
    expect(screen.queryByTestId('compact-filter-view-all')).toBeFalsy();
    expect(screen.queryByTestId('compact-filter-scrollbar')).toBeFalsy();
    expect(
      container.querySelector(
        '.ant-pro-form-compact-filter-search-wrap-has-suffix',
      ),
    ).toBeTruthy();

    // 清空后移除预留内边距类名
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await waitFor(() => {
      expect(
        container.querySelector(
          '.ant-pro-form-compact-filter-search-wrap-has-suffix',
        ),
      ).toBeFalsy();
    });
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
    const input = await screen.findByPlaceholderText('请输入普通');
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
    render(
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
    // 键盘 Enter 打开文本标签编辑弹层
    fireEvent.keyDown(tag, { key: 'Enter' });
    const input = await screen.findByTestId('compact-filter-text-edit-input');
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

  it('🪕 dateMonth schema field opens generic picker panel, not pending text prefix', async () => {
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
    expect(screen.queryByTestId('compact-filter-pending-month')).toBeFalsy();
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

  it('🪕 IME composition Enter does not commit pending text or edit popover', async () => {
    render(
      <CompactFilter>
        <CompactFilter.input name="name" label="名称" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-name'));
    const input = (await screen.findByPlaceholderText(
      '请输入名称',
    )) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '中文' } });
    // 输入法确认候选的 Enter（isComposing / keyCode 229）不应提交标签
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    fireEvent.keyUp(input, { key: 'Enter' });
    expect(screen.getByTestId('compact-filter-pending-name')).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-tag-name')).toBeFalsy();
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    fireEvent.keyUp(input, { key: 'Enter' });
    expect(screen.getByTestId('compact-filter-pending-name')).toBeTruthy();
    // 普通 Enter 正常提交
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.keyUp(input, { key: 'Enter' });
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-pending-name')).toBeFalsy(),
    );
    expect(screen.getByTestId('compact-filter-tag-name').textContent).toContain(
      '中文',
    );

    // 文本编辑 Popover 同样拦截输入法确认候选的 Enter
    fireEvent.click(screen.getByTestId('compact-filter-tag-name'));
    const editInput = (await screen.findByTestId(
      'compact-filter-text-edit-input',
    )) as HTMLInputElement;
    fireEvent.change(editInput, { target: { value: '中文改' } });
    fireEvent.keyDown(editInput, { key: 'Enter', isComposing: true });
    fireEvent.keyUp(editInput, { key: 'Enter' });
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(editInput, { key: 'Enter', keyCode: 229 });
    fireEvent.keyUp(editInput, { key: 'Enter' });
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(editInput, { key: 'Enter' });
    fireEvent.keyUp(editInput, { key: 'Enter' });
    await expectPanelClosed('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-tag-name').textContent).toContain(
      '中文改',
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

  it('🪕 digitRange single-element array and start-only input keep start direction', async () => {
    // 既有单元素数组 [10]（如外部回填）与竖排面板只填首端 [10, undefined] 都应显示 ≥ 10
    const onFinish = vi.fn();
    render(
      <CompactFilter initialValues={{ initPrice: [10] }} onFinish={onFinish}>
        <CompactFilter.digitRange name="initPrice" label="初始价" />
        <CompactFilter.digitRange name="price" label="价格" />
      </CompactFilter>,
    );
    expect(
      (await screen.findByTestId('compact-filter-tag-initPrice')).textContent,
    ).toContain('≥ 10');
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
        expect.objectContaining({
          initPrice: [10],
          price: [10, undefined],
        }),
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

  it('🪕 builtin digitRange renders vertical min/max inputs with swap, single-sided and Enter confirm', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.digitRange name="amount" label="金额" />
        <CompactFilter.digitRange name="minOnly" label="下限" />
      </CompactFilter>,
    );

    // 竖排两行最小值 / 最大值输入框，颠倒输入确认时自动交换
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-amount'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    expect(rangeFields.textContent).toContain('最小值');
    expect(rangeFields.textContent).toContain('最大值');
    const [minInput, maxInput] = Array.from(
      rangeFields.querySelectorAll('input'),
    );
    fireEvent.change(minInput, { target: { value: '500' } });
    fireEvent.change(maxInput, { target: { value: '100' } });
    fireEvent.keyDown(maxInput, { key: 'Enter' });
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-amount').textContent,
    ).toContain('100 - 500');

    // 单边范围：只填最小值显示 ≥ 50
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-minOnly'));
    const rangeFields2 = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const minOnlyInput = rangeFields2.querySelectorAll('input')[0];
    fireEvent.change(minOnlyInput, { target: { value: '50' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-minOnly').textContent,
    ).toContain('≥ 50');

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: [100, 500],
          minOnly: [50, undefined],
        }),
      ),
    );
  });

  it('🪕 builtin date/time ranges render two stacked single pickers instead of horizontal RangePicker', async () => {
    render(
      <CompactFilter
        initialValues={{
          createdAt: [dayjs('2026-12-01'), undefined],
          updatedAt: [
            dayjs('2026-12-01 09:00:00'),
            dayjs('2026-12-02 18:30:00'),
          ],
          period: [
            dayjs('09:00:00', 'HH:mm:ss'),
            dayjs('18:00:00', 'HH:mm:ss'),
          ],
        }}
      >
        <CompactFilter.dateRange name="createdAt" label="创建时间" />
        <CompactFilter.dateTimeRange name="updatedAt" label="更新时间" />
        <CompactFilter.timeRange name="period" label="时段" />
      </CompactFilter>,
    );

    // 单边日期标签保留 ≥ 方向，且面板使用两个独立竖排 DatePicker（非 .ant-picker-range）
    const createdTag = await screen.findByTestId(
      'compact-filter-tag-createdAt',
    );
    expect(createdTag.textContent).toContain('≥ 2026-12-01');
    fireEvent.click(createdTag);
    const dateFields = await screen.findByTestId('compact-filter-range-fields');
    expect(dateFields.querySelectorAll('.ant-picker')).toHaveLength(2);
    expect(dateFields.querySelector('.ant-picker-range')).toBeFalsy();
    expect(dateFields.textContent).toContain('开始日期');
    expect(dateFields.textContent).toContain('结束日期');
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // dateTimeRange 与 timeRange 同样使用竖排独立控件
    fireEvent.click(screen.getByTestId('compact-filter-tag-updatedAt'));
    const dtFields = await screen.findByTestId('compact-filter-range-fields');
    expect(dtFields.querySelectorAll('.ant-picker')).toHaveLength(2);
    expect(dtFields.querySelector('.ant-picker-range')).toBeFalsy();
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    fireEvent.click(screen.getByTestId('compact-filter-tag-period'));
    const timeFields = await screen.findByTestId('compact-filter-range-fields');
    expect(timeFields.querySelectorAll('.ant-picker')).toHaveLength(2);
    expect(timeFields.querySelector('.ant-picker-range')).toBeFalsy();
    expect(timeFields.textContent).toContain('开始时间');
    expect(timeFields.textContent).toContain('结束时间');
  });

  it('🪕 scroll overflow toggles directional edge fade classes with scrollLeft', async () => {
    const { container } = render(
      <CompactFilter
        initialValues={{
          a: '第一条很长的筛选条件',
          b: '第二条很长的筛选条件',
          c: '第三条很长的筛选条件',
        }}
      >
        <CompactFilter.text name="a" label="字段A" />
        <CompactFilter.text name="b" label="字段B" />
        <CompactFilter.text name="c" label="字段C" />
      </CompactFilter>,
    );
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags-scroll',
    ) as HTMLElement;
    expect(tagsEl).toBeTruthy();

    let mockScrollWidth = 480;
    const mockClientWidth = 200;
    let mockScrollLeft = 0;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      configurable: true,
      get: () => mockScrollWidth,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      configurable: true,
      get: () => mockClientWidth,
    });
    Object.defineProperty(tagsEl, 'scrollLeft', {
      configurable: true,
      get: () => mockScrollLeft,
      set: (value: number) => {
        mockScrollLeft = value;
      },
    });

    // 起点：仅右侧溢出
    fireEvent.scroll(tagsEl);
    await waitFor(() => {
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-right',
        ),
      ).toBe(true);
    });
    expect(
      tagsEl.classList.contains(
        'ant-pro-form-compact-filter-tags-scroll-fade-left',
      ),
    ).toBe(false);
    expect(
      tagsEl.classList.contains(
        'ant-pro-form-compact-filter-tags-scroll-fade-both',
      ),
    ).toBe(false);

    // 滚到中间：左右双侧溢出
    mockScrollLeft = 100;
    fireEvent.scroll(tagsEl);
    await waitFor(() => {
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-both',
        ),
      ).toBe(true);
    });

    // 滚到尾部：仅左侧溢出
    mockScrollLeft = 280;
    fireEvent.scroll(tagsEl);
    await waitFor(() => {
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-left',
        ),
      ).toBe(true);
    });

    // 未溢出时无渐隐类
    mockScrollWidth = 200;
    mockScrollLeft = 0;
    fireEvent.scroll(tagsEl);
    await waitFor(() => {
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-left',
        ),
      ).toBe(false);
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-right',
        ),
      ).toBe(false);
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-both',
        ),
      ).toBe(false);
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

  it('🪕 timeRange compares time-of-day across calendar dates and honors format precision', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter
        onFinish={onFinish}
        initialValues={{
          crossDayOrdered: [
            dayjs('2026-12-02 09:00:00'),
            dayjs('2026-12-01 18:00:00'),
          ],
          crossDayReversed: [
            dayjs('2026-12-01 18:00:00'),
            dayjs('2026-12-02 09:00:00'),
          ],
          hhmmSameMinute: [
            dayjs('2026-12-01 09:30:45'),
            dayjs('2026-12-01 09:30:10'),
          ],
        }}
      >
        <CompactFilter.timeRange name="crossDayOrdered" label="跨日正序" />
        <CompactFilter.timeRange name="crossDayReversed" label="跨日逆序" />
        <CompactFilter.timeRange
          name="hhmmSameMinute"
          label="分精度"
          fieldProps={{ format: 'HH:mm' }}
        />
      </CompactFilter>,
    );

    // 09:00:00 -> 18:00:00 即使底层日期跨日也不得颠倒
    fireEvent.click(
      await screen.findByTestId('compact-filter-tag-crossDayOrdered'),
    );
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-crossDayOrdered').textContent,
    ).toContain('09:00:00 - 18:00:00');

    // 18:00:00 -> 09:00:00 即使结束日期更晚也按时刻自动交换
    fireEvent.click(screen.getByTestId('compact-filter-tag-crossDayReversed'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-crossDayReversed').textContent,
    ).toContain('09:00:00 - 18:00:00');

    // HH:mm 同分钟忽略隐藏秒数不交换
    fireEvent.click(screen.getByTestId('compact-filter-tag-hhmmSameMinute'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    expect(onFinish.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({
        crossDayOrdered: ['09:00:00', '18:00:00'],
        crossDayReversed: ['09:00:00', '18:00:00'],
        hhmmSameMinute: ['09:30', '09:30'],
      }),
    );
  });

  it('🪕 date ranges compare by unit rather than milliseconds while dateTimeRange compares time', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const sameDayStart = dayjs('2026-12-05 18:00:00');
    const sameDayEnd = dayjs('2026-12-05 09:00:00');
    const sameMonthStart = dayjs('2026-12-20');
    const sameMonthEnd = dayjs('2026-12-02');
    render(
      <CompactFilter
        formRef={formRef}
        initialValues={{
          dayRange: [sameDayStart, sameDayEnd],
          monthRange: [sameMonthStart, sameMonthEnd],
          dateTime: [sameDayStart, sameDayEnd],
          dateWithShowTime: [sameDayStart, sameDayEnd],
        }}
      >
        <CompactFilter.dateRange name="dayRange" label="日期" />
        <CompactFilter.monthRange name="monthRange" label="月份" />
        <CompactFilter.dateTimeRange name="dateTime" label="日期时间" />
        <CompactFilter.dateRange
          name="dateWithShowTime"
          label="带时间日期"
          fieldProps={{ showTime: true, format: 'YYYY-MM-DD HH:mm:ss' }}
        />
      </CompactFilter>,
    );

    // dateRange 同天不同时间戳不交换
    fireEvent.click(await screen.findByTestId('compact-filter-tag-dayRange'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const dayVal = formRef.current?.getFieldValue('dayRange') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(dayVal[0].hour()).toBe(18);
    expect(dayVal[1].hour()).toBe(9);

    // monthRange 同月不同日不交换
    fireEvent.click(screen.getByTestId('compact-filter-tag-monthRange'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const monthVal = formRef.current?.getFieldValue('monthRange') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(monthVal[0].date()).toBe(20);
    expect(monthVal[1].date()).toBe(2);

    // dateTimeRange 同天时间颠倒自动交换
    fireEvent.click(screen.getByTestId('compact-filter-tag-dateTime'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-dateTime').textContent,
    ).toContain('2026-12-05 09:00:00 - 2026-12-05 18:00:00');

    // dateRange 显式开启 showTime 时同样按时间交换
    fireEvent.click(screen.getByTestId('compact-filter-tag-dateWithShowTime'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-dateWithShowTime').textContent,
    ).toContain('2026-12-05 09:00:00 - 2026-12-05 18:00:00');
  });

  it('🪕 builtin range supports disabled tuple [boolean, boolean] without locking the editable side or swapping', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter
        onFinish={onFinish}
        initialValues={{
          partialLock: [100, 200],
          fullLock: [10, 20],
        }}
      >
        <CompactFilter.digitRange
          name="partialLock"
          label="部分锁定"
          fieldProps={{ disabled: [true, false] as unknown as boolean }}
        />
        <CompactFilter.digitRange
          name="fullLock"
          label="全锁定"
          fieldProps={{ disabled: [true, true] as unknown as boolean }}
        />
      </CompactFilter>,
    );

    // [true, true] 整项禁用，不可打开编辑
    const fullTag = await screen.findByTestId('compact-filter-tag-fullLock');
    expect(fullTag.className).toContain('compact-filter-tag-disabled');
    fireEvent.click(fullTag);
    expect(screen.queryByTestId('compact-filter-panel')).toBeFalsy();

    // [true, false] 允许打开编辑，仅首端禁用、尾端可编辑，且确认时不交换覆盖锁定首端
    const partialTag = screen.getByTestId('compact-filter-tag-partialLock');
    expect(partialTag.className).not.toContain('compact-filter-tag-disabled');
    fireEvent.click(partialTag);
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const [startInput, endInput] = Array.from(
      rangeFields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    expect(startInput.disabled).toBe(true);
    expect(endInput.disabled).toBe(false);
    fireEvent.change(endInput, { target: { value: '50' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-partialLock').textContent,
    ).toContain('100 - 50');
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ partialLock: [100, 50] }),
      ),
    );
  });

  it('🪕 builtin ranges adapt RangePicker props, omit digitRange separator props, and call fieldProps.onChange', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const digitOnChange = vi.fn();
    const dateOnChange = vi.fn();
    const disabledTime = vi.fn(() => ({}));
    const disabledDate = vi.fn(() => false);
    const startVal = dayjs('2026-12-01 08:00:00');
    const endVal = dayjs('2026-12-05 18:00:00');

    try {
      render(
        <CompactFilter
          initialValues={{
            amount: [10, 20],
            period: [startVal, endVal],
          }}
        >
          <CompactFilter.digitRange
            name="amount"
            label="金额"
            fieldProps={
              {
                separator: '至',
                separatorWidth: 40,
                id: 'amount-range',
                onChange: digitOnChange,
              } as Record<string, unknown>
            }
          />
          <CompactFilter.dateTimeRange
            name="period"
            label="周期"
            fieldProps={{
              showTime: {
                defaultValue: [
                  dayjs('00:00:00', 'HH:mm:ss'),
                  dayjs('23:59:59', 'HH:mm:ss'),
                ],
                defaultOpenValue: [
                  dayjs('00:00:00', 'HH:mm:ss'),
                  dayjs('23:59:59', 'HH:mm:ss'),
                ],
              },
              defaultPickerValue: [dayjs('2026-11-01'), dayjs('2026-12-01')],
              disabledDate,
              disabledTime,
              onChange: dateOnChange,
            }}
          />
        </CompactFilter>,
      );

      // digitRange 透传时剔除 separator / separatorWidth，确认与清空均通知 fieldProps.onChange
      fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
      const digitFields = await screen.findByTestId(
        'compact-filter-range-fields',
      );
      const [minInput, maxInput] = Array.from(
        digitFields.querySelectorAll('input'),
      );
      // 字符串 id 只落在起始端
      expect(minInput.id).toBe('amount-range');
      expect(maxInput.id).toBe('');
      fireEvent.change(maxInput, { target: { value: '50' } });
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      await expectPanelClosed('compact-filter-panel');
      expect(digitOnChange).toHaveBeenCalledWith([10, 50]);

      // 清空两端确认同样通知 onChange(undefined)
      fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
      const digitFields2 = await screen.findByTestId(
        'compact-filter-range-fields',
      );
      const [min2, max2] = Array.from(digitFields2.querySelectorAll('input'));
      fireEvent.change(min2, { target: { value: '' } });
      fireEvent.change(max2, { target: { value: '' } });
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      await expectPanelClosed('compact-filter-panel');
      expect(digitOnChange).toHaveBeenLastCalledWith(undefined);

      // dateTimeRange 适配 tuple showTime / defaultPickerValue / disabledTime / disabledDate
      fireEvent.click(screen.getByTestId('compact-filter-tag-period'));
      const dateFields = await screen.findByTestId(
        'compact-filter-range-fields',
      );
      const [startPickerInput, endPickerInput] = Array.from(
        dateFields.querySelectorAll('.ant-picker-input input'),
      ) as HTMLElement[];
      fireEvent.mouseDown(startPickerInput);
      fireEvent.click(startPickerInput);
      await waitFor(() => expect(disabledTime).toHaveBeenCalled());
      // 起始端刚打开时另一端尚未激活：from 为 undefined（与 RangePicker 契约一致）
      expect(disabledTime).toHaveBeenCalledWith(
        expect.anything(),
        'start',
        expect.objectContaining({ from: undefined }),
      );
      expect(disabledDate).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ from: undefined }),
      );
      disabledTime.mockClear();
      fireEvent.mouseDown(endPickerInput);
      fireEvent.click(endPickerInput);
      await waitFor(() =>
        expect(disabledTime).toHaveBeenCalledWith(
          expect.anything(),
          'end',
          expect.objectContaining({ from: startVal }),
        ),
      );
      // 未做修改直接确认：与 RangePicker 一致，不触发 fieldProps.onChange
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      await expectPanelClosed('compact-filter-panel');
      expect(dateOnChange).not.toHaveBeenCalled();

      // 修改结束日期后确认：回调收到 Dayjs 元组与按 showTime 格式化的字符串
      //（showTime 的端点选择器选日期后要再点「确定」才提交，时间部分沿用原值）
      fireEvent.click(screen.getByTestId('compact-filter-tag-period'));
      const reopenedFields = await screen.findByTestId(
        'compact-filter-range-fields',
      );
      const [, reopenedEndInput] = Array.from(
        reopenedFields.querySelectorAll('.ant-picker-input input'),
      ) as HTMLInputElement[];
      const nextEnd = dayjs('2026-12-06 18:00:00');
      fireEvent.mouseDown(reopenedEndInput);
      fireEvent.click(reopenedEndInput);
      const endDropdown = await waitFor(() => {
        const dropdowns = Array.from(
          document.querySelectorAll<HTMLElement>(
            '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
          ),
        );
        const last = dropdowns.at(-1);
        expect(last?.querySelector('td[title="2026-12-06"]')).toBeTruthy();
        return last!;
      });
      fireEvent.click(endDropdown.querySelector('td[title="2026-12-06"]')!);
      fireEvent.click(endDropdown.querySelector('.ant-picker-ok button')!);
      await waitFor(() =>
        expect(reopenedEndInput.value).toBe('2026-12-06 18:00:00'),
      );
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      await expectPanelClosed('compact-filter-panel');
      expect(dateOnChange).toHaveBeenLastCalledWith(
        [startVal, nextEnd],
        ['2026-12-01 08:00:00', '2026-12-06 18:00:00'],
      );

      // 隐藏挂载的 digitRange 字段本身由 loadableField 异步加载，加载完成时
      // antd 会为透传的 separatorWidth 打一条未识别属性告警，与本面板无关；
      // 这里只断言内置范围面板的输入框没有带出 separator / separatorWidth
      const panelSeparatorWarnings = consoleErrorSpy.mock.calls.filter(
        (args) =>
          args.some((arg) => String(arg).includes('separatorWidth')) &&
          args.some((arg) => String(arg).includes('BuiltinRangeFields')),
      );
      expect(panelSeparatorWarnings).toEqual([]);
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('🪕 textArea helper and textarea schema edit in generic textarea panel', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish}>
        <CompactFilter.textArea name="remark" label="备注" />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-remark'));
    expect(screen.queryByTestId('compact-filter-pending-remark')).toBeFalsy();
    const panel = await screen.findByTestId('compact-filter-panel');
    const textarea = panel.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();
    fireEvent.change(textarea, { target: { value: '第一行\n第二行' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() =>
      expect(onFinish).toHaveBeenCalledWith(
        expect.objectContaining({ remark: '第一行\n第二行' }),
      ),
    );
  });

  it('🪕 BetaSchemaForm valueType=textarea opens generic textarea panel', async () => {
    render(
      <BetaSchemaForm
        layoutType="CompactFilter"
        columns={[{ title: '说明', dataIndex: 'desc', valueType: 'textarea' }]}
      />,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-desc'));
    expect(screen.queryByTestId('compact-filter-pending-desc')).toBeFalsy();
    const panel = await screen.findByTestId('compact-filter-panel');
    expect(panel.querySelector('textarea')).toBeTruthy();
  });

  it('🪕 password edit preserves leading/trailing whitespace and tail keyword skips password fields', async () => {
    const onFinish = vi.fn();
    render(
      <CompactFilter onFinish={onFinish} initialValues={{ pwd: 'init' }}>
        <CompactFilter.password name="pwd" label="密码" />
      </CompactFilter>,
    );

    // 尾部输入关键字并回车不得把明文写入密码字段
    const tail = await screen.findByPlaceholderText('点击此处添加筛选条件');
    fireEvent.change(tail, { target: { value: 'plain-keyword' } });
    fireEvent.keyDown(tail, { key: 'Enter' });
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(1));
    expect(onFinish.mock.calls[0][0].pwd).toBe('init');

    // 编辑密码保留首尾空格
    fireEvent.click(screen.getByTestId('compact-filter-tag-pwd'));
    const editInput = (await screen.findByTestId(
      'compact-filter-text-edit-input',
    )) as HTMLInputElement;
    expect(editInput.hasAttribute('autofocus')).toBe(false);
    fireEvent.change(editInput, { target: { value: '  secret  ' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalledTimes(2));
    expect(onFinish.mock.calls[1][0].pwd).toBe('  secret  ');
  });

  it('🪕 RTL scroll uses negative scrollLeft for tail, edges, track click, and thumb drag', async () => {
    const { container } = render(
      <ConfigProvider direction="rtl">
        <CompactFilter initialValues={{ a: '一', b: '二', c: '三' }}>
          <CompactFilter.text name="a" label="字段A" />
          <CompactFilter.text name="b" label="字段B" />
          <CompactFilter.text name="c" label="字段C" />
        </CompactFilter>
      </ConfigProvider>,
    );
    await screen.findByTestId('compact-filter-tag-c');
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags-scroll',
    ) as HTMLElement;
    let mockScrollLeft = 0;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      configurable: true,
      get: () => 900,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      configurable: true,
      get: () => 300,
    });
    Object.defineProperty(tagsEl, 'scrollLeft', {
      configurable: true,
      get: () => mockScrollLeft,
      set: (value: number) => {
        mockScrollLeft = value;
      },
    });

    fireEvent(window, new Event('resize'));
    // RTL 贴尾为 -maxScroll = -600，此时只有右侧（起始端）溢出
    await waitFor(() => expect(mockScrollLeft).toBe(-600));
    await waitFor(() => {
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-right',
        ),
      ).toBe(true);
    });
    const scrollbar = await screen.findByTestId('compact-filter-scrollbar');
    const thumb = screen.getByTestId('compact-filter-scrollbar-thumb');
    expect((thumb as HTMLElement).style.left).toBe('0px');

    // 点轨道最右端：跳回起始端 scrollLeft = 0
    scrollbar.getBoundingClientRect = () =>
      ({ left: 0, width: 300 }) as DOMRect;
    fireEvent.pointerDown(scrollbar, { clientX: 295 });
    fireEvent.pointerUp(window);
    expect(mockScrollLeft).toBe(0);

    // 拖 thumb 向左 100px：scrollLeft 减少 300（到 -300）
    fireEvent.pointerDown(thumb, { clientX: 250 });
    fireEvent.pointerMove(window, { clientX: 150 });
    fireEvent.pointerUp(window);
    expect(mockScrollLeft).toBe(-300);
    await waitFor(() => {
      expect(
        tagsEl.classList.contains(
          'ant-pro-form-compact-filter-tags-scroll-fade-both',
        ),
      ).toBe(true);
    });
  });

  it('🪕 overflow=wrap inserts line break before pending text prefix when remaining space cannot fit input', async () => {
    const { container } = render(
      <CompactFilter overflow="wrap" initialValues={{ status: 'open' }}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );
    const statusTag = await screen.findByTestId('compact-filter-tag-status');
    const wrapper = container.querySelector(
      '.ant-input-affix-wrapper',
    ) as HTMLElement;
    let tagRight = 250;
    wrapper.getBoundingClientRect = () =>
      ({ left: 0, right: 300, width: 300, top: 0, bottom: 32 }) as DOMRect;
    statusTag.getBoundingClientRect = () =>
      ({
        left: 4,
        right: tagRight,
        width: tagRight - 4,
        top: 4,
        bottom: 26,
      }) as DOMRect;

    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-keyword'));
    const pendingEl = await screen.findByTestId(
      'compact-filter-pending-keyword',
    );
    pendingEl.getBoundingClientRect = () =>
      ({ left: 0, right: 56, width: 56, top: 4, bottom: 26 }) as DOMRect;

    // 剩余 50px < 56 + 120 + gaps：插入换行占位，前缀随输入框换到下一行
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(screen.getByTestId('compact-filter-wrap-break')).toBeTruthy(),
    );

    // 剩余空间充足（230px >= 56 + 120 + gaps）：不插换行占位
    tagRight = 70;
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-wrap-break')).toBeFalsy(),
    );
  });

  it('🪕 IME composition Backspace / ArrowDown / Escape do not clear prefix or remove tag', async () => {
    render(
      <CompactFilter initialValues={{ status: 'open' }}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-status');
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-keyword'));
    const input = await screen.findByPlaceholderText('请输入关键词');
    expect(screen.getByTestId('compact-filter-pending-keyword')).toBeTruthy();

    // 输入法组合中按 Backspace / Escape 不得清掉 pending 前缀或前一个标签
    fireEvent.keyDown(input, { key: 'Backspace', isComposing: true });
    fireEvent.keyDown(input, { key: 'Backspace', keyCode: 229 });
    fireEvent.keyDown(input, { key: 'Escape', isComposing: true });
    expect(screen.getByTestId('compact-filter-pending-keyword')).toBeTruthy();
    expect(screen.getByTestId('compact-filter-tag-status')).toBeTruthy();

    // 非组合态按 Backspace 先清前缀，再按删前一个标签
    fireEvent.keyDown(input, { key: 'Backspace' });
    await waitFor(() =>
      expect(
        screen.queryByTestId('compact-filter-pending-keyword'),
      ).toBeFalsy(),
    );
    expect(screen.getByTestId('compact-filter-tag-status')).toBeTruthy();

    // 组合态按 Backspace / ArrowDown 仍不删标签、不弹添加面板
    fireEvent.keyDown(input, { key: 'Backspace', isComposing: true });
    fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true });
    expect(screen.getByTestId('compact-filter-tag-status')).toBeTruthy();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    await expectPanelClosed('compact-filter-add-panel');

    // 对照：非组合态按 ArrowDown 正常打开添加面板
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-expanded')).toBe('true');
  });

  it('🪕 clicking a custom tagRender opens edit panel without bubbling to add panel', async () => {
    render(
      <CompactFilter
        initialValues={{ status: 'open' }}
        tagRender={({ label, valueText }) => (
          <span data-testid="custom-chip">
            {label}={valueText}
          </span>
        )}
      >
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );
    const customChip = await screen.findByTestId('custom-chip');
    fireEvent.click(customChip);
    expect(
      await screen.findByTestId('compact-filter-option-status-closed'),
    ).toBeTruthy();
    expect(screen.queryByTestId('compact-filter-add-panel')).toBeFalsy();
  });

  it('🪕 weekRange and quarterRange preserve string initialValues across edit and confirm', async () => {
    const onFinish = vi.fn();
    render(
      <ConfigProvider locale={zhCN}>
        <CompactFilter
          onFinish={onFinish}
          initialValues={{
            isoWeek: ['2026-W05', '2026-W08'],
            zhWeek: ['2026-5周', '2026-8周'],
            quarter: ['2026-Q1', '2026-Q3'],
          }}
        >
          <CompactFilter.weekRange name="isoWeek" label="ISO周" />
          <CompactFilter.weekRange name="zhWeek" label="中文周" />
          <CompactFilter.quarterRange name="quarter" label="季度" />
        </CompactFilter>
      </ConfigProvider>,
    );

    // ISO 周字符串回填到两个独立 WeekPicker 且确认不丢值
    fireEvent.click(await screen.findByTestId('compact-filter-tag-isoWeek'));
    const isoFields = await screen.findByTestId('compact-filter-range-fields');
    const [isoStart, isoEnd] = Array.from(
      isoFields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    expect(isoStart.value).toBe('2026-5周');
    expect(isoEnd.value).toBe('2026-8周');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-tag-isoWeek')).toBeTruthy();

    // 本地化周字符串同样正确回填
    fireEvent.click(screen.getByTestId('compact-filter-tag-zhWeek'));
    const zhFields = await screen.findByTestId('compact-filter-range-fields');
    const [zhStart, zhEnd] = Array.from(
      zhFields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    expect(zhStart.value).toBe('2026-5周');
    expect(zhEnd.value).toBe('2026-8周');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    // 季度字符串回填并保留
    fireEvent.click(screen.getByTestId('compact-filter-tag-quarter'));
    const qFields = await screen.findByTestId('compact-filter-range-fields');
    const [qStart, qEnd] = Array.from(
      qFields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    expect(qStart.value).toBe('2026-Q1');
    expect(qEnd.value).toBe('2026-Q3');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    fireEvent.click(document.querySelector('.ant-input-search-btn')!);
    await waitFor(() => expect(onFinish).toHaveBeenCalled());
    expect(onFinish.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({
        isoWeek: ['2026-W05', '2026-W08'],
        zhWeek: ['2026-W05', '2026-W08'],
      }),
    );
  });

  it('🪕 dateRange honors fieldProps.picker override for labels, formatting, and unit comparison', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <ConfigProvider locale={zhCN}>
        <CompactFilter
          formRef={formRef}
          initialValues={{
            monthViaPicker: [dayjs('2026-03-20'), dayjs('2026-03-02')],
          }}
        >
          <CompactFilter.dateRange
            name="monthViaPicker"
            label="月份"
            fieldProps={{ picker: 'month' }}
          />
        </CompactFilter>
      </ConfigProvider>,
    );

    const tag = await screen.findByTestId('compact-filter-tag-monthViaPicker');
    expect(tag.textContent).toContain('2026-03 - 2026-03');
    fireEvent.click(tag);
    const fields = await screen.findByTestId('compact-filter-range-fields');
    expect(fields.textContent).toContain('开始月份');
    expect(fields.textContent).toContain('结束月份');
    const [startInput, endInput] = Array.from(
      fields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    expect(startInput.value).toBe('2026-03');
    expect(endInput.value).toBe('2026-03');
    // 同月不同日确认时不交换（按 month 粒度比较，而非 day）
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const val = formRef.current?.getFieldValue('monthViaPicker') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(val[0].date()).toBe(20);
    expect(val[1].date()).toBe(2);
  });

  it('🪕 compareDateByUnit aligns week boundaries with zh_CN Monday-start vs en_US Sunday-start', () => {
    // Vitest inline 模式下 CJS locale 副作用可能注册到外层 dayjs，显式注册到当前实例
    dayjs.locale(zhCNDayjs, undefined, true);
    const sun = dayjs('2026-01-04');
    const mon = dayjs('2026-01-05');
    // zh_CN 周一起始：2026-01-04(周日) 属于上一周，2026-01-05(周一) 属于下一周
    expect(compareDateByUnit(sun, mon, 'week', 'zh_CN')).toBeLessThan(0);
    // en_US 周日起始：周日与次日周一属于同一周
    expect(compareDateByUnit(sun, mon, 'week', 'en_US')).toBe(0);
  });

  it('🪕 builtin ranges honor order=false, showTime.format precision, and array/function format', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const fnOnChange = vi.fn();
    render(
      <CompactFilter
        formRef={formRef}
        initialValues={{
          unordered: [dayjs('2026-12-20'), dayjs('2026-12-01')],
          minutePrecision: [
            dayjs('2026-12-05 09:30:45'),
            dayjs('2026-12-05 09:30:10'),
          ],
          customFmt: [dayjs('2026-12-01'), dayjs('2026-12-05')],
          arrayFmt: ['2026/12/01', '2026/12/05'],
        }}
      >
        <CompactFilter.dateRange
          name="unordered"
          label="不排序"
          fieldProps={{ order: false }}
        />
        <CompactFilter.dateTimeRange
          name="minutePrecision"
          label="分精度"
          fieldProps={{
            format: 'YYYY-MM-DD HH:mm',
            showTime: { format: 'HH:mm' },
          }}
        />
        <CompactFilter.dateRange
          name="customFmt"
          label="函数格式"
          fieldProps={{
            format: (v: dayjs.Dayjs) => `D:${v.format('MM-DD')}`,
            onChange: fnOnChange,
          }}
        />
        <CompactFilter.dateRange
          name="arrayFmt"
          label="数组格式"
          fieldProps={{ format: ['YYYY/MM/DD', 'YYYY-MM-DD'] }}
        />
      </CompactFilter>,
    );

    // order=false 确认时不自动交换
    fireEvent.click(await screen.findByTestId('compact-filter-tag-unordered'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-unordered').textContent,
    ).toContain('2026-12-20 - 2026-12-01');

    // dateTimeRange showTime.format='HH:mm' 同分钟忽略隐藏秒数不交换
    fireEvent.click(screen.getByTestId('compact-filter-tag-minutePrecision'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const mpVal = formRef.current?.getFieldValue('minutePrecision') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(mpVal[0].second()).toBe(45);
    expect(mpVal[1].second()).toBe(10);

    // 函数格式同时用于标签展示与 onChange dateStrings
    const customTag = screen.getByTestId('compact-filter-tag-customFmt');
    expect(customTag.textContent).toContain('D:12-01 - D:12-05');
    fireEvent.click(customTag);
    await screen.findByTestId('compact-filter-range-fields');
    // 未做修改直接确认不触发 onChange；选一个新的结束日期后才通知
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(fnOnChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('compact-filter-tag-customFmt'));
    const customFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const [, customEndInput] = Array.from(
      customFields.querySelectorAll('.ant-picker-input input'),
    ) as HTMLInputElement[];
    fireEvent.mouseDown(customEndInput);
    fireEvent.click(customEndInput);
    const customEndCell = await waitFor(() => {
      const cell = document.querySelector<HTMLElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) td[title="2026-12-06"]',
      );
      expect(cell).toBeTruthy();
      return cell!;
    });
    fireEvent.click(customEndCell);
    await waitFor(() => expect(customEndInput.value).toBe('D:12-06'));
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(fnOnChange).toHaveBeenLastCalledWith(expect.any(Array), [
      'D:12-01',
      'D:12-06',
    ]);

    // 数组格式解析并展示首格式
    fireEvent.click(screen.getByTestId('compact-filter-tag-arrayFmt'));
    const arrFields = await screen.findByTestId('compact-filter-range-fields');
    const [arrStart, arrEnd] = Array.from(
      arrFields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    expect(arrStart.value).toBe('2026/12/01');
    expect(arrEnd.value).toBe('2026/12/05');
  });

  it('🪕 clearing an existing textArea tag removes chip unless pinned by defaultActiveFields', async () => {
    render(
      <CompactFilter
        defaultActiveFields={['pinnedRemark']}
        initialValues={{ remark: 'line1\nline2', pinnedRemark: 'keep' }}
      >
        <CompactFilter.textArea name="remark" label="备注" />
        <CompactFilter.textArea name="pinnedRemark" label="固定备注" />
      </CompactFilter>,
    );

    // 非固定 textArea 清空并确认后移除标签，不留空芯片
    fireEvent.click(await screen.findByTestId('compact-filter-tag-remark'));
    const panel = await screen.findByTestId('compact-filter-panel');
    const textarea = panel.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: '' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.queryByTestId('compact-filter-tag-remark')).toBeFalsy();

    // defaultActiveFields 钉住的 textArea 清空并确认后保留空芯片
    fireEvent.click(screen.getByTestId('compact-filter-tag-pinnedRemark'));
    const panel2 = await screen.findByTestId('compact-filter-panel');
    const textarea2 = panel2.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(textarea2, { target: { value: '' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-tag-pinnedRemark')).toBeTruthy();
  });

  it('🪕 RTL Popover defaults to bottomRight placement and anchors to tag right edge', async () => {
    const { container } = render(
      <ConfigProvider direction="rtl">
        <CompactFilter initialValues={{ status: 'open' }}>
          <CompactFilter.select
            name="status"
            label="状态"
            valueEnum={{ open: '待处理', closed: '已完成' }}
          />
        </CompactFilter>
      </ConfigProvider>,
    );
    const box = container.querySelector(
      '.ant-pro-form-compact-filter-box-wrap',
    ) as HTMLElement;
    const tag = await screen.findByTestId('compact-filter-tag-status');
    box.getBoundingClientRect = () =>
      ({ left: 20, right: 620, width: 600, top: 0, bottom: 32 }) as DOMRect;
    tag.getBoundingClientRect = () =>
      ({ left: 520, right: 615, width: 95, top: 4, bottom: 26 }) as DOMRect;

    fireEvent.click(tag);
    await screen.findByTestId('compact-filter-panel');
    const anchor = container.querySelector(
      '.ant-pro-form-compact-filter-anchor',
    ) as HTMLElement;
    // RTL 锚定到标签右边缘 rect.right - boxRect.left = 595
    expect(anchor.style.left).toBe('595px');
    expect(
      document.querySelector('.ant-popover-placement-bottomRight'),
    ).toBeTruthy();
  });

  it('🪕 overflow=wrap re-measures break when typing into pending input reserves suffix padding', async () => {
    const { container } = render(
      <CompactFilter overflow="wrap" defaultActiveFields={['status']}>
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );
    const statusTag = await screen.findByTestId('compact-filter-tag-status');
    const wrapper = container.querySelector(
      '.ant-input-affix-wrapper',
    ) as HTMLElement;
    wrapper.style.paddingRight = '11px';
    wrapper.getBoundingClientRect = () =>
      ({ left: 0, right: 260, width: 260, top: 0, bottom: 32 }) as DOMRect;
    statusTag.getBoundingClientRect = () =>
      ({ left: 4, right: 80, width: 76, top: 4, bottom: 26 }) as DOMRect;

    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-keyword'));
    const pendingEl = await screen.findByTestId(
      'compact-filter-pending-keyword',
    );
    pendingEl.getBoundingClientRect = () =>
      ({ left: 84, right: 140, width: 56, top: 4, bottom: 26 }) as DOMRect;

    // 初始无条件：paddingRight=11，remaining=169 >= needed(4+56+4+99.6=163.6)，不换行
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-wrap-break')).toBeFalsy(),
    );
    expect(
      container.querySelector(
        '.ant-pro-form-compact-filter-search-wrap-has-suffix',
      ),
    ).toBeFalsy();

    // 键入字符后 allowClear 出现，wrap-has-suffix 预留右侧内边距 31px：
    // remaining=149 < needed(4+56+4+91.6=155.6)，触发换行
    wrapper.style.paddingRight = '31px';
    fireEvent.change(screen.getByPlaceholderText('请输入关键词'), {
      target: { value: 'a' },
    });
    await waitFor(() =>
      expect(screen.getByTestId('compact-filter-wrap-break')).toBeTruthy(),
    );
    expect(
      container.querySelector(
        '.ant-pro-form-compact-filter-search-wrap-has-suffix',
      ),
    ).toBeTruthy();
  });

  it('🪕 user scroll away cancels pending scheduled tail scroll', async () => {
    const { container } = render(
      <CompactFilter initialValues={{ a: '一', b: '二' }}>
        <CompactFilter.text name="a" label="字段A" />
        <CompactFilter.text name="b" label="字段B" />
        <CompactFilter.text name="c" label="字段C" />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-b');
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags-scroll',
    ) as HTMLElement;
    let mockScrollLeft = 200;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      configurable: true,
      get: () => 600,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      configurable: true,
      get: () => 200,
    });
    Object.defineProperty(tagsEl, 'scrollLeft', {
      configurable: true,
      get: () => mockScrollLeft,
      set: (value: number) => {
        mockScrollLeft = value;
      },
    });

    // 新增标签触发 80ms 贴尾校正，随后用户立刻滚到头部（scrollLeft = 10）
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-c'));
    const input = await screen.findByPlaceholderText('请输入字段C');
    fireEvent.change(input, { target: { value: '三' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByTestId('compact-filter-tag-c');

    mockScrollLeft = 10;
    fireEvent.scroll(tagsEl);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
    });
    // 80ms 延迟回调已被取消，不得把用户滚回尾部
    expect(mockScrollLeft).toBe(10);
  });

  it('🪕 panel-range-datetime class follows effective range type and showTime', async () => {
    render(
      <CompactFilter
        defaultActiveFields={[
          'dtDefault',
          'dtNoTime',
          'dtMonth',
          'dtTime',
          'dtPickerDate',
          'dtPickerDateNoTime',
          'dDefault',
          'dShowTime',
          'dShowTimeObj',
          'dYearShowTime',
          'mPickerDate',
          'mPickerDateShowTime',
        ]}
        initialValues={{
          dtPickerDate: [
            dayjs('2026-12-01 09:30:00'),
            dayjs('2026-12-02 18:45:00'),
          ],
          dtNoTime: [
            dayjs('2026-12-01 09:30:00'),
            dayjs('2026-12-02 18:45:00'),
          ],
          dShowTime: [
            dayjs('2026-12-01 09:30:00'),
            dayjs('2026-12-02 18:45:00'),
          ],
        }}
      >
        <CompactFilter.dateTimeRange name="dtDefault" label="默认日期时间" />
        <CompactFilter.dateTimeRange
          name="dtNoTime"
          label="关闭时间"
          fieldProps={{ showTime: false }}
        />
        <CompactFilter.dateTimeRange
          name="dtMonth"
          label="月选择器"
          fieldProps={{ picker: 'month' }}
        />
        <CompactFilter.dateTimeRange
          name="dtTime"
          label="时间选择器"
          fieldProps={{ picker: 'time' }}
        />
        <CompactFilter.dateTimeRange
          name="dtPickerDate"
          label="日期时间显式date"
          fieldProps={{ picker: 'date' }}
        />
        <CompactFilter.dateTimeRange
          name="dtPickerDateNoTime"
          label="日期时间显式date关时间"
          fieldProps={{ picker: 'date', showTime: false }}
        />
        <CompactFilter.dateRange name="dDefault" label="默认日期" />
        <CompactFilter.dateRange
          name="dShowTime"
          label="日期开时间"
          fieldProps={{ showTime: true }}
        />
        <CompactFilter.dateRange
          name="dShowTimeObj"
          label="日期开时间配置"
          fieldProps={{ showTime: { format: 'HH:mm' } }}
        />
        <CompactFilter.dateRange
          name="dYearShowTime"
          label="年选择器带showTime"
          fieldProps={{ picker: 'year', showTime: true }}
        />
        <CompactFilter.monthRange
          name="mPickerDate"
          label="月改日期"
          fieldProps={{ picker: 'date' }}
        />
        <CompactFilter.monthRange
          name="mPickerDateShowTime"
          label="月改日期时间"
          fieldProps={{ picker: 'date', showTime: true }}
        />
      </CompactFilter>,
    );

    // 未显式传 format 时标签展示同样遵循 effective showTime
    expect(
      (await screen.findByTestId('compact-filter-tag-dShowTime')).textContent,
    ).toContain('2026-12-01 09:30:00 - 2026-12-02 18:45:00');
    expect(
      screen.getByTestId('compact-filter-tag-dtPickerDate').textContent,
    ).toContain('2026-12-01 09:30:00 - 2026-12-02 18:45:00');
    expect(
      screen.getByTestId('compact-filter-tag-dtNoTime').textContent,
    ).toContain('2026-12-01 - 2026-12-02');
    expect(
      screen.getByTestId('compact-filter-tag-dtNoTime').textContent,
    ).not.toContain('09:30:00');

    const cases: [string, boolean][] = [
      ['dtDefault', true],
      ['dtNoTime', false],
      ['dtMonth', false],
      ['dtTime', false],
      ['dtPickerDate', true],
      ['dtPickerDateNoTime', false],
      ['dDefault', false],
      ['dShowTime', true],
      ['dShowTimeObj', true],
      ['dYearShowTime', false],
      ['mPickerDate', false],
      ['mPickerDateShowTime', true],
    ];

    for (const [key, shouldHaveDatetimeClass] of cases) {
      fireEvent.click(await screen.findByTestId(`compact-filter-tag-${key}`));
      const panel = await screen.findByTestId('compact-filter-panel');
      expect(
        panel.classList.contains(
          'ant-pro-form-compact-filter-panel-range-datetime',
        ),
      ).toBe(shouldHaveDatetimeClass);
      if (key === 'mPickerDate') {
        expect(panel.textContent).toContain('开始日期');
      }
      fireEvent.click(screen.getByTestId('compact-filter-cancel'));
      await expectPanelClosed('compact-filter-panel');
    }
  });

  it('🪕 Esc closes inner DatePicker / TimePicker dropdown before closing CompactFilter panel', async () => {
    const isDropdownVisible = (selector: string) =>
      Array.from(document.querySelectorAll(selector)).some((el) => {
        const htmlEl = el as HTMLElement;
        return (
          htmlEl.style.pointerEvents !== 'none' &&
          htmlEl.style.display !== 'none' &&
          !Array.from(htmlEl.classList).some((cls) => cls.endsWith('-hidden'))
        );
      });

    const onRangeOpenChange = vi.fn();
    const onSingleDateOpenChange = vi.fn();

    render(
      <CompactFilter
        defaultActiveFields={['dateRange', 'timeRange', 'singleDate']}
      >
        <CompactFilter.dateRange
          name="dateRange"
          label="日期范围"
          fieldProps={{ onOpenChange: onRangeOpenChange }}
        />
        <CompactFilter.timeRange name="timeRange" label="时间范围" />
        <CompactFilter.date
          name="singleDate"
          label="单个日期"
          fieldProps={{ onOpenChange: onSingleDateOpenChange }}
        />
      </CompactFilter>,
    );

    // 1. 内置 dateRange：输入框按 Esc 先关 DatePicker 弹层，面板保持打开；再按 Esc 关面板
    fireEvent.click(await screen.findByTestId('compact-filter-tag-dateRange'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const startDateInput = rangeFields.querySelector(
      'input',
    ) as HTMLInputElement;
    fireEvent.mouseDown(startDateInput);
    fireEvent.click(startDateInput);
    await waitFor(() =>
      expect(isDropdownVisible('.ant-picker-dropdown')).toBe(true),
    );
    expect(onRangeOpenChange).toHaveBeenCalledWith(true);

    fireEvent.keyDown(startDateInput, {
      key: 'Escape',
      keyCode: 27,
      which: 27,
    });
    await waitFor(() =>
      expect(isDropdownVisible('.ant-picker-dropdown')).toBe(false),
    );
    expect(onRangeOpenChange).toHaveBeenCalledWith(false);
    // CompactFilter 面板必须保持打开
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();

    // 再次按 Esc 关闭整个 CompactFilter 面板
    fireEvent.keyDown(startDateInput, {
      key: 'Escape',
      keyCode: 27,
      which: 27,
    });
    await expectPanelClosed('compact-filter-panel');

    // 2. 内置 timeRange：在 document 上按 Esc（经 Portal onEsc 关闭 TimePicker），面板保持打开
    fireEvent.click(screen.getByTestId('compact-filter-tag-timeRange'));
    const timeFields = await screen.findByTestId('compact-filter-range-fields');
    const startTimeInput = timeFields.querySelector(
      'input',
    ) as HTMLInputElement;
    fireEvent.mouseDown(startTimeInput);
    fireEvent.click(startTimeInput);
    await waitFor(() =>
      expect(isDropdownVisible('.ant-picker-dropdown')).toBe(true),
    );

    fireEvent.keyDown(document, { key: 'Escape', keyCode: 27, which: 27 });
    await waitFor(() =>
      expect(isDropdownVisible('.ant-picker-dropdown')).toBe(false),
    );
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');

    // 3. generic 单个 DatePicker：按 Esc 先关弹层再关面板，同时透传 fieldProps.onOpenChange
    fireEvent.click(screen.getByTestId('compact-filter-tag-singleDate'));
    const singlePanel = await screen.findByTestId('compact-filter-panel');
    const singleDateInput = singlePanel.querySelector(
      'input',
    ) as HTMLInputElement;
    fireEvent.mouseDown(singleDateInput);
    fireEvent.click(singleDateInput);
    await waitFor(() =>
      expect(isDropdownVisible('.ant-picker-dropdown')).toBe(true),
    );
    expect(onSingleDateOpenChange).toHaveBeenCalledWith(true);

    fireEvent.keyDown(singleDateInput, {
      key: 'Escape',
      keyCode: 27,
      which: 27,
    });
    await waitFor(() =>
      expect(isDropdownVisible('.ant-picker-dropdown')).toBe(false),
    );
    expect(onSingleDateOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();

    fireEvent.keyDown(singleDateInput, {
      key: 'Escape',
      keyCode: 27,
      which: 27,
    });
    await expectPanelClosed('compact-filter-panel');
  });

  it('🪕 Esc handles FieldSet nested ProFormDatePicker, switching range pickers, and custom prefixCls', async () => {
    const isDropdownVisible = (selector: string) =>
      Array.from(document.querySelectorAll(selector)).some((el) => {
        const htmlEl = el as HTMLElement;
        return (
          htmlEl.style.pointerEvents !== 'none' &&
          htmlEl.style.display !== 'none' &&
          !Array.from(htmlEl.classList).some((cls) => cls.endsWith('-hidden'))
        );
      });

    render(
      <ConfigProvider prefixCls="custom">
        <CompactFilter defaultActiveFields={['fieldSetDate', 'range']}>
          <CompactFilter.fieldSet name="fieldSetDate" label="组合日期">
            <ProFormDatePicker name="innerDate" />
          </CompactFilter.fieldSet>
          <CompactFilter.dateRange name="range" label="日期范围" />
        </CompactFilter>
      </ConfigProvider>,
    );

    // FieldSet 内嵌 ProFormDatePicker（走 DOM 焦点与弹层检测）+ 自定义 prefixCls
    fireEvent.click(
      await screen.findByTestId('compact-filter-tag-fieldSetDate'),
    );
    const panel = await screen.findByTestId('compact-filter-panel');
    const nestedInput = panel.querySelector('input') as HTMLInputElement;
    fireEvent.mouseDown(nestedInput);
    fireEvent.click(nestedInput);
    await waitFor(() =>
      expect(isDropdownVisible('.custom-picker-dropdown')).toBe(true),
    );
    fireEvent.keyDown(nestedInput, { key: 'Escape', keyCode: 27, which: 27 });
    await waitFor(() =>
      expect(isDropdownVisible('.custom-picker-dropdown')).toBe(false),
    );
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(nestedInput, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');

    // 内置范围从开始选择器切换到结束选择器后再按 Esc，仍优先关内层弹层
    fireEvent.click(screen.getByTestId('compact-filter-tag-range'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const [startInput, endInput] = Array.from(
      rangeFields.querySelectorAll('input'),
    ) as HTMLInputElement[];
    fireEvent.mouseDown(startInput);
    fireEvent.click(startInput);
    await waitFor(() =>
      expect(isDropdownVisible('.custom-picker-dropdown')).toBe(true),
    );
    fireEvent.mouseDown(endInput);
    fireEvent.click(endInput);
    await waitFor(() =>
      expect(isDropdownVisible('.custom-picker-dropdown')).toBe(true),
    );
    fireEvent.keyDown(endInput, { key: 'Escape', keyCode: 27, which: 27 });
    await waitFor(() =>
      expect(isDropdownVisible('.custom-picker-dropdown')).toBe(false),
    );
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(endInput, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');
  });

  it('🪕 Esc closes inner Select / Cascader / TreeSelect dropdown before closing CompactFilter panel', async () => {
    render(
      <CompactFilter
        defaultActiveFields={['searchSelect', 'cascader', 'treeSelect']}
      >
        <CompactFilter.searchSelect
          name="searchSelect"
          label="搜索选择"
          options={[
            { label: '选项A', value: 'a' },
            { label: '选项B', value: 'b' },
          ]}
        />
        <CompactFilter.cascader
          name="cascader"
          label="级联"
          fieldProps={{
            options: [
              {
                value: 'zj',
                label: '浙江',
                children: [{ value: 'hz', label: '杭州' }],
              },
            ],
          }}
        />
        <CompactFilter.treeSelect
          name="treeSelect"
          label="树选择"
          fieldProps={{
            treeData: [{ title: '研发部', value: 'rd' }],
          }}
        />
      </CompactFilter>,
    );

    for (const key of ['searchSelect', 'cascader', 'treeSelect']) {
      fireEvent.click(await screen.findByTestId(`compact-filter-tag-${key}`));
      const panel = await screen.findByTestId('compact-filter-panel');
      const selectRoot = panel.querySelector('.ant-select') as HTMLElement;
      const combobox = panel.querySelector(
        'input[role="combobox"]',
      ) as HTMLInputElement;
      fireEvent.mouseDown(selectRoot);
      await waitFor(() => {
        expect(selectRoot.classList.contains('ant-select-open')).toBe(true);
      });

      // 第一次按 Esc：仅关闭内层下拉，CompactFilter 面板保持打开
      fireEvent.keyDown(combobox, { key: 'Escape', keyCode: 27, which: 27 });
      await waitFor(() => {
        expect(selectRoot.classList.contains('ant-select-open')).toBe(false);
      });
      expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();

      // 第二次按 Esc：关闭整个 CompactFilter 面板
      fireEvent.keyDown(combobox, { key: 'Escape', keyCode: 27, which: 27 });
      await expectPanelClosed('compact-filter-panel');
    }
  });

  it('🪕 external open DatePicker outside CompactFilter does not block Esc closing CompactFilter panel', async () => {
    render(
      <div>
        <DatePicker open />
        <CompactFilter
          defaultActiveFields={[
            'range',
            'singleDate',
            'defaultOpenDate',
            'fieldSetDate',
          ]}
        >
          <CompactFilter.dateRange name="range" label="日期范围" />
          <CompactFilter.date name="singleDate" label="单个日期" />
          <CompactFilter.date
            name="defaultOpenDate"
            label="默认展开日期"
            fieldProps={{ defaultOpen: true }}
          />
          <CompactFilter.fieldSet name="fieldSetDate" label="组合日期">
            <ProFormDatePicker name="innerDate" />
          </CompactFilter.fieldSet>
        </CompactFilter>
      </div>,
    );

    // 1. 内置 range 未展开内部弹层时，直接按 Esc 即可关闭面板
    fireEvent.click(await screen.findByTestId('compact-filter-tag-range'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.keyDown(document, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');

    // 2. generic 单个 DatePicker 打开并聚焦后，第 1 次 Esc 关内部弹层，第 2 次 Esc 必须关闭面板（不受外部 DatePicker 干扰）
    fireEvent.click(screen.getByTestId('compact-filter-tag-singleDate'));
    const singlePanel = await screen.findByTestId('compact-filter-panel');
    const singleInput = singlePanel.querySelector('input') as HTMLInputElement;
    fireEvent.mouseDown(singleInput);
    fireEvent.click(singleInput);
    fireEvent.focus(singleInput);
    fireEvent.keyDown(singleInput, { key: 'Escape', keyCode: 27, which: 27 });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(singleInput, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');

    // 3. defaultOpen DatePicker：第 1 次 Esc 关内部弹层，第 2 次在 document（非 Element target）按 Esc 关闭面板且不抛错
    fireEvent.click(screen.getByTestId('compact-filter-tag-defaultOpenDate'));
    const defaultOpenPanel = await screen.findByTestId('compact-filter-panel');
    const defaultOpenInput = defaultOpenPanel.querySelector(
      'input',
    ) as HTMLInputElement;
    fireEvent.keyDown(defaultOpenInput, {
      key: 'Escape',
      keyCode: 27,
      which: 27,
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');

    // 4. FieldSet 嵌套 ProFormDatePicker 同样不被外部 DatePicker 锁死
    fireEvent.click(screen.getByTestId('compact-filter-tag-fieldSetDate'));
    const fsPanel = await screen.findByTestId('compact-filter-panel');
    const fsInput = fsPanel.querySelector('input') as HTMLInputElement;
    fireEvent.mouseDown(fsInput);
    fireEvent.click(fsInput);
    fireEvent.focus(fsInput);
    fireEvent.keyDown(fsInput, { key: 'Escape', keyCode: 27, which: 27 });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    fireEvent.keyDown(fsInput, { key: 'Escape', keyCode: 27, which: 27 });
    await expectPanelClosed('compact-filter-panel');
  });

  it('🪕 Esc in CompactFilter inside Modal / Drawer / window listener layers cleanly without premature close', async () => {
    const windowEscSpy = vi.fn();
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') windowEscSpy();
    };
    window.addEventListener('keydown', onWindowKeyDown);

    try {
      const onModalCancel = vi.fn();
      const { unmount } = render(
        <Modal open onCancel={onModalCancel}>
          <CompactFilter
            defaultActiveFields={['dr']}
            initialValues={{ kw: 'hello' }}
          >
            <CompactFilter.dateRange name="dr" label="日期范围" />
            <CompactFilter.text name="kw" label="关键词" />
            <CompactFilter.input name="note" label="备注" />
          </CompactFilter>
        </Modal>,
      );

      // 1. dateRange 内层 DatePicker 打开：第 1 次 Esc 关 DatePicker，第 2 次关面板，第 3 次才冒泡到 window / Modal
      fireEvent.click(await screen.findByTestId('compact-filter-tag-dr'));
      const fields = await screen.findByTestId('compact-filter-range-fields');
      const startInput = fields.querySelector('input') as HTMLInputElement;
      fireEvent.mouseDown(startInput);
      fireEvent.click(startInput);
      await waitFor(() =>
        expect(
          Array.from(document.querySelectorAll('.ant-picker-dropdown')).some(
            (el) => (el as HTMLElement).style.pointerEvents !== 'none',
          ),
        ).toBe(true),
      );
      fireEvent.keyDown(startInput, { key: 'Escape', keyCode: 27, which: 27 });
      await waitFor(() =>
        expect(
          Array.from(document.querySelectorAll('.ant-picker-dropdown')).some(
            (el) => (el as HTMLElement).style.pointerEvents !== 'none',
          ),
        ).toBe(false),
      );
      expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
      expect(windowEscSpy).not.toHaveBeenCalled();
      expect(onModalCancel).not.toHaveBeenCalled();

      fireEvent.keyDown(startInput, { key: 'Escape', keyCode: 27, which: 27 });
      await expectPanelClosed('compact-filter-panel');
      expect(windowEscSpy).not.toHaveBeenCalled();
      expect(onModalCancel).not.toHaveBeenCalled();

      // 2. 文本编辑面板按 Esc 关闭面板时不冒泡到 window / Modal
      fireEvent.click(screen.getByTestId('compact-filter-tag-kw'));
      const editInput = await screen.findByTestId(
        'compact-filter-text-edit-input',
      );
      fireEvent.keyDown(editInput, { key: 'Escape', keyCode: 27, which: 27 });
      await expectPanelClosed('compact-filter-panel');
      expect(windowEscSpy).not.toHaveBeenCalled();
      expect(onModalCancel).not.toHaveBeenCalled();

      // 3. 尾部输入框：有待输入前缀/关键字/添加面板时 Esc 仅清理内部状态，不冒泡；全部为空时 Esc 放行给外层
      fireEvent.click(screen.getByTestId('compact-filter-add'));
      fireEvent.click(await screen.findByTestId('compact-filter-add-note'));
      const pendingTailInput = (await screen.findByPlaceholderText(
        '请输入备注',
      )) as HTMLInputElement;
      fireEvent.keyDown(pendingTailInput, {
        key: 'Escape',
        keyCode: 27,
        which: 27,
      });
      await waitFor(() =>
        expect(screen.queryByTestId('compact-filter-pending-note')).toBeFalsy(),
      );
      expect(windowEscSpy).not.toHaveBeenCalled();
      expect(onModalCancel).not.toHaveBeenCalled();

      const emptyTailInput = screen.getByPlaceholderText(
        '点击此处添加筛选条件',
      ) as HTMLInputElement;
      fireEvent.change(emptyTailInput, { target: { value: 'draft' } });
      fireEvent.keyDown(emptyTailInput, {
        key: 'Escape',
        keyCode: 27,
        which: 27,
      });
      await waitFor(() => expect(emptyTailInput.value).toBe(''));
      expect(windowEscSpy).not.toHaveBeenCalled();

      // 无任何展开状态且输入为空时，尾部输入框按 Esc 放行给外层监听
      fireEvent.keyDown(emptyTailInput, {
        key: 'Escape',
        keyCode: 27,
        which: 27,
      });
      expect(windowEscSpy).toHaveBeenCalledTimes(1);
      unmount();

      // 4. Drawer 内文本编辑面板按 Esc 不关闭 Drawer
      windowEscSpy.mockClear();
      const onDrawerClose = vi.fn();
      render(
        <Drawer open onClose={onDrawerClose}>
          <CompactFilter initialValues={{ kw: 'drawer' }}>
            <CompactFilter.text name="kw" label="关键词" />
          </CompactFilter>
        </Drawer>,
      );
      fireEvent.click(await screen.findByTestId('compact-filter-tag-kw'));
      const drawerEditInput = await screen.findByTestId(
        'compact-filter-text-edit-input',
      );
      fireEvent.keyDown(drawerEditInput, {
        key: 'Escape',
        keyCode: 27,
        which: 27,
      });
      await expectPanelClosed('compact-filter-panel');
      expect(windowEscSpy).not.toHaveBeenCalled();
      expect(onDrawerClose).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('keydown', onWindowKeyDown);
    }
  });

  it('🪕 preserves parent ConfigProvider and field-level semantic popup classNames inside filter panel', async () => {
    render(
      <ConfigProvider
        datePicker={{
          classNames: { popup: { root: 'parent-dp-popup' } },
        }}
        select={{
          classNames: () => ({ popup: { root: 'parent-select-popup' } }),
        }}
      >
        <CompactFilter defaultActiveFields={['d', 's']}>
          <CompactFilter.date
            name="d"
            label="日期"
            fieldProps={{
              classNames: { popup: { root: 'field-dp-popup' } },
            }}
          />
          <CompactFilter.searchSelect
            name="s"
            label="选择"
            options={[{ label: 'A', value: 'a' }]}
            fieldProps={{
              classNames: { popup: { root: 'field-select-popup' } },
            }}
          />
        </CompactFilter>
      </ConfigProvider>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-tag-d'));
    const datePanel = await screen.findByTestId('compact-filter-panel');
    const dateInput = datePanel.querySelector('input') as HTMLInputElement;
    fireEvent.mouseDown(dateInput);
    fireEvent.click(dateInput);
    await waitFor(() => {
      const popup = document.querySelector('.ant-picker-dropdown');
      expect(popup?.classList.contains('parent-dp-popup')).toBe(true);
      expect(popup?.classList.contains('field-dp-popup')).toBe(true);
    });
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    fireEvent.click(screen.getByTestId('compact-filter-tag-s'));
    const selectPanel = await screen.findByTestId('compact-filter-panel');
    const selectRoot = selectPanel.querySelector('.ant-select') as HTMLElement;
    fireEvent.mouseDown(selectRoot);
    await waitFor(() => {
      const popup = document.querySelector('.ant-select-dropdown');
      expect(popup?.classList.contains('parent-select-popup')).toBe(true);
      expect(popup?.classList.contains('field-select-popup')).toBe(true);
    });
  });

  it('🪕 registers shrinkable Grid/Flex CSS rules and form rootClassName for scroll and wrap modes', async () => {
    const { container, rerender } = render(
      <div style={{ display: 'grid', gap: 16 }}>
        <CompactFilter
          overflow="scroll"
          tagMaxWidth={280}
          className="custom-cf-class"
          rootClassName="custom-cf-root"
          defaultActiveFields={['status', 'channel']}
          initialValues={{ status: 'open', channel: ['online', 'store'] }}
        >
          <CompactFilter.select
            name="status"
            label="状态"
            valueEnum={{ open: '待处理', closed: '已完成' }}
          />
          <CompactFilter.select
            name="channel"
            label="渠道"
            valueEnum={{ online: '线上商城', store: '线下门店' }}
            fieldProps={{ mode: 'multiple' }}
          />
        </CompactFilter>
      </div>,
    );

    const scrollTag = await screen.findByTestId('compact-filter-tag-status');
    // scroll 模式下标签保留完整 tagMaxWidth，允许在滚动条内按上限展示
    expect(scrollTag.style.maxWidth).toBe('280px');

    const form = container.querySelector('form');
    const root = container.querySelector('.ant-pro-form-compact-filter');
    expect(form).toBeTruthy();
    expect(root).toBeTruthy();
    // BaseForm 的 <form> 挂上 compact-filter-form 类并保留用户 className / rootClassName
    expect(form?.classList.contains('ant-pro-form-compact-filter-form')).toBe(
      true,
    );
    expect(form?.classList.contains('custom-cf-class')).toBe(true);
    expect(form?.classList.contains('custom-cf-root')).toBe(true);
    // <form> 必须携带与容器相同的 cssinjs hash 类，确保 -form 样式规则生效
    const rootHashClasses = Array.from(root?.classList ?? []).filter((cls) =>
      cls.startsWith('css-'),
    );
    rootHashClasses.forEach((cls) => {
      expect(form?.classList.contains(cls)).toBe(true);
    });

    const css = Array.from(document.querySelectorAll('style[data-css-hash]'))
      .map((style) => style.textContent ?? '')
      .join('\n');

    // <form> -> compact-filter -> box-wrap -> search -> affix-wrapper 整条链路声明 min-width: 0
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-form\{[^}]*min-width:\s*0/,
    );
    expect(css).toMatch(/\.ant-pro-form-compact-filter\{[^}]*min-width:\s*0/);
    // box-wrap 用单列 minmax(0, 1fr) 网格压零 min-content 宽度，
    // 即使外层再包普通 div（如 ProTable 工具栏或业务 Grid/Flex），
    // scroll 标签、wrap 长标签与尾部待输入前缀都不会撑破容器
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-box-wrap\{[^}]*min-width:\s*0[^}]*display:\s*grid[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    );
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search\{[^}]*min-width:\s*0/,
    );
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search\s+\.ant-input-affix-wrapper\{[^}]*min-width:\s*0/,
    );
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search\.ant-input-affix-wrapper\{[^}]*min-width:\s*0/,
    );
    // prefix 清除 antd 默认 margin-inline-end，避免与 gap 叠加产生双重间距
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search\s+\.ant-input-prefix\s*>\s*\*:not\(:last-child\)\{[^}]*margin-inline-end:\s*0/,
    );
    // pending-prop 在窄容器下可省略截断，避免越界覆盖尾部输入框文字
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-pending-prop\{[^}]*min-width:\s*0[^}]*max-width:\s*100%[^}]*overflow:\s*hidden[^}]*text-overflow:\s*ellipsis/,
    );
    // wrap 模式下 tags-wrap 展开为 display: contents，且默认/自定义标签受容器宽度约束
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search-wrap-mode\s+\.ant-input-affix-wrapper\s+\.ant-pro-form-compact-filter-tags-wrap\{[^}]*display:\s*contents/,
    );
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search-wrap-mode\.ant-input-affix-wrapper\s+\.ant-pro-form-compact-filter-tags-wrap\{[^}]*display:\s*contents/,
    );
    expect(css).toMatch(
      /\.ant-pro-form-compact-filter-search-wrap-mode\s+\.ant-input-affix-wrapper\s+\.ant-pro-form-compact-filter-tag-custom\{[^}]*max-width:\s*100%/,
    );

    // 切到 wrap 模式后，单个标签的 maxWidth 受 min(tagMaxWidth, 100%) 约束，避免窄容器下撑出边框
    rerender(
      <div style={{ display: 'grid', gap: 16 }}>
        <CompactFilter
          overflow="wrap"
          tagMaxWidth={280}
          className="custom-cf-class"
          rootClassName="custom-cf-root"
          defaultActiveFields={['status', 'channel']}
          initialValues={{ status: 'open', channel: ['online', 'store'] }}
        >
          <CompactFilter.select
            name="status"
            label="状态"
            valueEnum={{ open: '待处理', closed: '已完成' }}
          />
          <CompactFilter.select
            name="channel"
            label="渠道"
            valueEnum={{ online: '线上商城', store: '线下门店' }}
            fieldProps={{ mode: 'multiple' }}
          />
        </CompactFilter>
      </div>,
    );
    const wrapTag = await screen.findByTestId('compact-filter-tag-status');
    expect(wrapTag.style.maxWidth).toBe('min(280px, 100%)');
  });

  it('🪕 clamps overlay scrollbar thumb when tags strip shrinks to 0 or below 24px', async () => {
    const { container } = render(
      <CompactFilter
        overflow="scroll"
        initialValues={{ status: 'open', channel: ['online', 'store'] }}
      >
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理' }}
        />
        <CompactFilter.select
          name="channel"
          label="渠道"
          valueEnum={{ online: '线上商城', store: '线下门店' }}
          fieldProps={{ mode: 'multiple' }}
        />
      </CompactFilter>,
    );
    await screen.findByTestId('compact-filter-tag-status');
    const tagsEl = container.querySelector(
      '.ant-pro-form-compact-filter-tags',
    ) as HTMLElement;
    let clientWidth = 16;
    let scrollLeft = 400;
    Object.defineProperty(tagsEl, 'scrollWidth', {
      value: 600,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'clientWidth', {
      get: () => clientWidth,
      configurable: true,
    });
    Object.defineProperty(tagsEl, 'scrollLeft', {
      get: () => scrollLeft,
      set: (value: number) => {
        scrollLeft = value;
      },
      configurable: true,
    });

    // clientWidth < 24 时 thumb 宽度不得超过 clientWidth，left 不得为负数
    fireEvent(window, new Event('resize'));
    const thumb = (await screen.findByTestId(
      'compact-filter-scrollbar-thumb',
    )) as HTMLElement;
    await waitFor(() => {
      expect(thumb.style.width).toBe('16px');
      expect(thumb.style.left).toBe('0px');
    });

    // clientWidth 收缩为 0（例如窄容器下尾部待输入前缀占满 prefix）时 thumb 清零，不产生负 left
    clientWidth = 0;
    fireEvent(window, new Event('resize'));
    await waitFor(() => {
      expect(thumb.style.width).toBe('0px');
      expect(thumb.style.left).toBe('0px');
    });
  });

  it('🪕 menu panels zero Popover container padding while multiple panel keeps padding and tags select-all', async () => {
    render(
      <CompactFilter
        defaultActiveFields={['status', 'channel']}
        popoverProps={{
          styles: { container: { borderRadius: 10 } },
        }}
      >
        <CompactFilter.select
          name="status"
          label="状态"
          valueEnum={{ open: '待处理', closed: '已完成' }}
        />
        <CompactFilter.select
          name="channel"
          label="渠道"
          fieldProps={{ mode: 'multiple' }}
          valueEnum={{ online: '线上', offline: '线下' }}
        />
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );

    // 1. 添加列表（menu 形态）：Popover container 内边距归零，同时保留用户 styles.container
    fireEvent.click(screen.getByTestId('compact-filter-add'));
    const addPanel = await screen.findByTestId('compact-filter-add-panel');
    const addContainer = addPanel.closest(
      '.ant-popover-container',
    ) as HTMLElement;
    expect(addContainer.style.padding).toBe('0px');
    expect(addContainer.style.borderRadius).toBe('10px');

    // 2. 单选编辑面板（menu 形态）：Popover container 同样归零
    fireEvent.click(await screen.findByTestId('compact-filter-tag-status'));
    const singlePanel = await screen.findByTestId('compact-filter-panel');
    const singleContainer = singlePanel.closest(
      '.ant-popover-container',
    ) as HTMLElement;
    expect(singleContainer.style.padding).toBe('0px');

    // 3. 多选编辑面板：保持 Popover 默认内边距，且全选复选框挂有显式 check-all 类名
    fireEvent.click(await screen.findByTestId('compact-filter-tag-channel'));
    const multiPanel = await screen.findByTestId('compact-filter-panel');
    const multiContainer = multiPanel.closest(
      '.ant-popover-container',
    ) as HTMLElement;
    expect(multiContainer.style.padding).toBe('');
    expect(multiContainer.style.borderRadius).toBe('10px');
    const selectAllWrapper = screen
      .getByTestId('compact-filter-select-all')
      .closest('.ant-checkbox-wrapper');
    expect(
      selectAllWrapper?.classList.contains(
        'ant-pro-form-compact-filter-check-all',
      ),
    ).toBe(true);
  });

  it('🪕 keeps wrap-has-suffix synchronized with rendered clear button when search button is hidden', async () => {
    const { container } = render(
      <CompactFilter overflow="wrap" submitter={{ submitButtonProps: false }}>
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>,
    );

    const searchEl = container.querySelector(
      '.ant-pro-form-compact-filter-search',
    ) as HTMLElement;
    const input = screen.getByTestId('compact-filter-add') as HTMLInputElement;

    // 初始无条件且无草稿输入：未渲染清除按钮，也不应挂 wrap-has-suffix
    expect(screen.queryByTestId('compact-filter-clear')).toBeNull();
    expect(
      searchEl.classList.contains(
        'ant-pro-form-compact-filter-search-wrap-has-suffix',
      ),
    ).toBe(false);

    // 隐藏搜索按钮时输入草稿关键词：补位清除按钮会渲染，必须同步挂上 wrap-has-suffix 预留留白
    fireEvent.change(input, { target: { value: 'abc' } });
    expect(screen.getByTestId('compact-filter-clear')).toBeTruthy();
    expect(
      searchEl.classList.contains(
        'ant-pro-form-compact-filter-search-wrap-has-suffix',
      ),
    ).toBe(true);

    // 回车落为条件标签后，补位清除按钮与 wrap-has-suffix 均继续保持
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByTestId('compact-filter-tag-keyword');
    expect(screen.getByTestId('compact-filter-clear')).toBeTruthy();
    expect(
      searchEl.classList.contains(
        'ant-pro-form-compact-filter-search-wrap-has-suffix',
      ),
    ).toBe(true);
  });

  it('🪕 builtin digitRange forwards fieldProps.onPressEnter before confirming on Enter', async () => {
    const onPressEnter = vi.fn();
    const formRef = React.createRef<ProFormInstance>();
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    try {
      render(
        <CompactFilter formRef={formRef} defaultActiveFields={['amount']}>
          <CompactFilter.digitRange
            name="amount"
            label="金额"
            fieldProps={{ onPressEnter } as Record<string, unknown>}
          />
        </CompactFilter>,
      );
      fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
      const rangeFields = await screen.findByTestId(
        'compact-filter-range-fields',
      );
      const [minInput] = Array.from(rangeFields.querySelectorAll('input'));
      fireEvent.change(minInput, { target: { value: '5' } });
      fireEvent.keyDown(minInput, { key: 'Enter', keyCode: 13 });
      // 字段回调收到一次回车，随后面板确认并写入单边范围
      expect(onPressEnter).toHaveBeenCalledTimes(1);
      expect(onPressEnter.mock.calls[0][0].key).toBe('Enter');
      await expectPanelClosed('compact-filter-panel');
      expect(formRef.current?.getFieldValue('amount')).toEqual([5, undefined]);
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('🪕 builtin dateRange renders legacy fieldProps.ranges as presets and prefers presets when both are set', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    try {
      const { unmount } = render(
        <CompactFilter defaultActiveFields={['span', 'both']}>
          <CompactFilter.dateRange
            name="span"
            label="日期"
            fieldProps={
              {
                ranges: {
                  上周: [dayjs('2026-03-02'), dayjs('2026-03-08')],
                  本周: () => [dayjs('2026-03-09'), dayjs('2026-03-15')],
                },
              } as Record<string, unknown>
            }
          />
          <CompactFilter.dateRange
            name="both"
            label="两者"
            fieldProps={
              {
                presets: [{ label: '预设', value: [dayjs('2026-01-01')] }],
                ranges: { 旧版: [dayjs('2026-02-01')] },
              } as Record<string, unknown>
            }
          />
        </CompactFilter>,
      );
      fireEvent.click(await screen.findByTestId('compact-filter-tag-span'));
      const fields = await screen.findByTestId('compact-filter-range-fields');
      // 旧版 ranges 以预设条渲染，取值函数在点击时解析；不透传到单端点控件
      expect(screen.queryByRole('button', { name: '上周' })).toBeTruthy();
      expect(fields.querySelector('[ranges]')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: '上周' }));
      const inputs = Array.from(fields.querySelectorAll('input'));
      expect(inputs[0].value).toBe('2026-03-02');
      expect(inputs[1].value).toBe('2026-03-08');
      fireEvent.click(screen.getByRole('button', { name: '本周' }));
      expect(inputs[0].value).toBe('2026-03-09');
      expect(inputs[1].value).toBe('2026-03-15');

      // 同时配置时 presets 优先，ranges 不参与渲染
      fireEvent.click(screen.getByTestId('compact-filter-tag-both'));
      await waitFor(() =>
        expect(screen.getByRole('button', { name: '预设' })).toBeTruthy(),
      );
      expect(screen.queryByRole('button', { name: '旧版' })).toBeNull();
      unmount();
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('🪕 builtin dateRange passes info.from only for the side activated first in this edit, matching RangePicker', async () => {
    // antd 文档里的另一种用法：以 from 为基准限制可选范围（距 from 不超过 7 天）。
    // from 为 undefined 时不产生任何禁用，因此打开中的选择器里日期格是否可选
    // 可以直接区分出该端是否收到了 from
    const withinSevenDays =
      () => (current: dayjs.Dayjs, info?: { from?: dayjs.Dayjs }) =>
        Boolean(
          info?.from &&
          Math.abs(current.diff(info.from as dayjs.Dayjs, 'day')) > 7,
        );
    const userOnFocus = vi.fn();
    const userOnOpenChange = vi.fn();
    const openDropdown = async () => {
      await waitFor(() => {
        expect(
          document.querySelectorAll(
            '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
          ).length,
        ).toBeGreaterThan(0);
      });
      const list = document.querySelectorAll(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
      );
      return list[list.length - 1] as HTMLElement;
    };
    const cellEnabled = (dropdown: HTMLElement, title: string) => {
      const cell = dropdown.querySelector(`td[title="${title}"]`);
      return !!cell && !cell.className.includes('ant-picker-cell-disabled');
    };
    render(
      <CompactFilter
        defaultActiveFields={['span', 'other']}
        initialValues={{
          span: [dayjs('2026-06-10'), dayjs('2026-06-20')],
          other: [dayjs('2026-03-01'), dayjs('2026-03-05')],
        }}
      >
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{
            onFocus: userOnFocus,
            onOpenChange: userOnOpenChange,
            disabledDate: withinSevenDays(),
          }}
        />
        <CompactFilter.dateRange
          name="other"
          label="其他"
          fieldProps={{ disabledDate: withinSevenDays() }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-tag-span'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const [startInput, endInput] = Array.from(fields.querySelectorAll('input'));

    // 1. 直接打开起始选择器：已有范围下没有任何一端被激活，from 为 undefined，
    //    距既有结束日 15 天的 06-05 仍可选（若把既有结束端当作 from 则会被禁用）
    fireEvent.mouseDown(startInput);
    fireEvent.click(startInput);
    const startDropdown = await openDropdown();
    expect(cellEnabled(startDropdown, '2026-06-05')).toBe(true);
    expect(cellEnabled(startDropdown, '2026-06-01')).toBe(true);
    // 字段自身的 onOpenChange / onFocus 仍被通知
    expect(userOnOpenChange).toHaveBeenCalledWith(true);
    fireEvent.focus(startInput);
    expect(userOnFocus).toHaveBeenCalled();
    expect(
      userOnFocus.mock.calls.every(([event]) => event.target === startInput),
    ).toBe(true);

    // 2. 重新选择起始日期（06-05）后打开结束选择器：以新起始日期为 from，
    //    距它 15 天的 06-20 被禁用，距它 5 天的 06-10 可选
    fireEvent.click(startDropdown.querySelector('td[title="2026-06-05"]')!);
    await waitFor(() => expect(startInput.value).toBe('2026-06-05'));
    fireEvent.mouseDown(endInput);
    fireEvent.click(endInput);
    const endDropdown = await openDropdown();
    expect(cellEnabled(endDropdown, '2026-06-20')).toBe(false);
    expect(cellEnabled(endDropdown, '2026-06-10')).toBe(true);

    // 3. 确认后重新打开：激活记录随上一次编辑结束而清空，
    //    直接打开结束选择器时 06-20 不再被 from 禁用
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    fireEvent.click(screen.getByTestId('compact-filter-tag-span'));
    const reopened = await screen.findByTestId('compact-filter-range-fields');
    const [, reopenedEnd] = Array.from(reopened.querySelectorAll('input'));
    fireEvent.mouseDown(reopenedEnd);
    fireEvent.click(reopenedEnd);
    const reopenedEndDropdown = await openDropdown();
    expect(cellEnabled(reopenedEndDropdown, '2026-06-20')).toBe(true);

    // 4. 面板开着时直接切到另一个范围字段：新字段同样从未激活状态开始
    fireEvent.click(screen.getByTestId('compact-filter-tag-other'));
    const switched = await waitFor(() => {
      const el = screen.getByTestId('compact-filter-range-fields');
      expect(el.querySelector('input')?.value).toBe('2026-03-01');
      return el;
    });
    const [, otherEnd] = Array.from(switched.querySelectorAll('input'));
    fireEvent.mouseDown(otherEnd);
    fireEvent.click(otherEnd);
    const otherEndDropdown = await openDropdown();
    expect(cellEnabled(otherEndDropdown, '2026-03-05')).toBe(true);
  });

  it('🪕 confirming a builtin range without edits neither rewrites the value nor fires onChange/onOk', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChange = vi.fn();
    const onOk = vi.fn();
    render(
      <CompactFilter
        formRef={formRef}
        defaultActiveFields={['span']}
        initialValues={{
          span: [dayjs('2026-05-10'), dayjs('2026-05-20')],
        }}
      >
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{ onChange, onOk }}
        />
      </CompactFilter>,
    );
    const before = formRef.current?.getFieldValue('span');
    fireEvent.click(await screen.findByTestId('compact-filter-tag-span'));
    await screen.findByTestId('compact-filter-range-fields');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    // 表单值没有被重写（仍是同一个引用），两个回调都未触发
    expect(formRef.current?.getFieldValue('span')).toBe(before);
    expect(onChange).not.toHaveBeenCalled();
    expect(onOk).not.toHaveBeenCalled();

    // 选择新的起始日期后确认：各触发一次，表单写入新范围
    fireEvent.click(screen.getByTestId('compact-filter-tag-span'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const [startInput] = Array.from(
      fields.querySelectorAll('.ant-picker-input input'),
    ) as HTMLInputElement[];
    fireEvent.mouseDown(startInput);
    fireEvent.click(startInput);
    const startCell = await waitFor(() => {
      const cell = document.querySelector<HTMLElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) td[title="2026-05-05"]',
      );
      expect(cell).toBeTruthy();
      return cell!;
    });
    fireEvent.click(startCell);
    await waitFor(() => expect(startInput.value).toBe('2026-05-05'));
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(
      (onChange.mock.calls[0][0] as dayjs.Dayjs[]).map((d) =>
        d.format('YYYY-MM-DD'),
      ),
    ).toEqual(['2026-05-05', '2026-05-20']);
    expect(onOk).toHaveBeenCalledTimes(1);
    expect(
      (formRef.current?.getFieldValue('span') as dayjs.Dayjs[]).map((d) =>
        d.format('YYYY-MM-DD'),
      ),
    ).toEqual(['2026-05-05', '2026-05-20']);
  });

  it('🪕 rolling back a generic editor keeps the value when the panel switches straight to another field under preserve={false}', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onValuesChange = vi.fn();
    const { container } = render(
      <CompactFilter
        formRef={formRef}
        preserve={false}
        initialValues={{ a: 1, b: 1 }}
        onValuesChange={onValuesChange}
      >
        <CompactFilter.digit name="a" label="A" />
        <CompactFilter.digit name="b" label="B" />
        <CompactFilter.digit name="c" label="C" />
      </CompactFilter>,
    );
    // 等隐藏区 light 字段的懒加载换装完成：换装会卸载过渡期的字段，preserve=false
    // 下这次卸载会把换装前写入的值重置为初始值，与这里要测的回滚路径无关
    await waitFor(() =>
      expect(
        container.querySelectorAll(
          '[data-testid="compact-filter-hidden-fields"] .ant-pro-core-field-label',
        ).length,
      ).toBe(3),
    );
    act(() => {
      formRef.current?.setFieldsValue({ a: 2 });
    });
    expect(formRef.current?.getFieldValue('a')).toBe(2);
    const expectTagA = (text: string) =>
      expect(screen.getByTestId('compact-filter-tag-a').textContent).toContain(
        text,
      );

    // 1. 编辑 A 期间直接点标签 B：A 的未确认草稿回滚为 2，而不是被卸载重置成初始值 1
    fireEvent.click(screen.getByTestId('compact-filter-tag-a'));
    const editorA = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector('input') as HTMLInputElement;
    expect(editorA.value).toBe('2');
    fireEvent.change(editorA, { target: { value: '7' } });
    fireEvent.click(screen.getByTestId('compact-filter-tag-b'));
    await waitFor(() =>
      expect(
        (
          screen
            .getByTestId('compact-filter-panel')
            .querySelector('input') as HTMLInputElement
        )?.value,
      ).toBe('1'),
    );
    expect(formRef.current?.getFieldValue('a')).toBe(2);
    expectTagA('2');
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ a: 2 }),
    );

    // 2. 编辑 A 期间直接打开添加列表（只列出还没有标签的 C）：同样回滚
    fireEvent.click(screen.getByTestId('compact-filter-tag-a'));
    const editorA2 = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector('input') as HTMLInputElement;
    fireEvent.change(editorA2, { target: { value: '9' } });
    expect(formRef.current?.getFieldValue('a')).toBe(9);
    const tail = container.querySelector(
      '.ant-pro-form-compact-filter-search input.ant-input, .ant-pro-form-compact-filter-search input',
    ) as HTMLInputElement;
    fireEvent.click(tail);
    await screen.findByTestId('compact-filter-add-c');
    expect(formRef.current?.getFieldValue('a')).toBe(2);
    expectTagA('2');
  });

  it('🪕 builtin dateRange applies fieldProps className/style/id to the panel and honors allowEmpty', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter
        formRef={formRef}
        defaultActiveFields={['span', 'plain']}
        initialValues={{
          span: [dayjs('2026-05-10'), dayjs('2026-05-20')],
          plain: [dayjs('2026-06-01'), dayjs('2026-06-02')],
        }}
      >
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={
            {
              className: 'custom-range-panel',
              style: { width: 420 },
              id: { start: 'span-start', end: 'span-end' },
              allowEmpty: [false, true],
            } as Record<string, unknown>
          }
        />
        <CompactFilter.dateRange
          name="plain"
          label="字符串 id"
          fieldProps={{ id: 'plain-range' } as Record<string, unknown>}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-tag-span'));
    const fields = (await screen.findByTestId(
      'compact-filter-range-fields',
    )) as HTMLElement;
    // 与 RangePicker 一致：className / style 落在整个范围控件（这里是两端点容器）上，
    // id 按端点拆分：{ start, end } 各落到一端
    expect(fields.className).toContain('custom-range-panel');
    expect(fields.style.width).toBe('420px');
    const [startInput, endInput] = Array.from(
      fields.querySelectorAll('.ant-picker-input input'),
    ) as HTMLInputElement[];
    expect(startInput.id).toBe('span-start');
    expect(endInput.id).toBe('span-end');

    // allowEmpty[0]=false：起始端没有清除按钮，删空输入再确认后表单值与标签
    // 都保持不变；结束端保留清除按钮
    const startPicker = startInput.closest('.ant-picker') as HTMLElement;
    const endPicker = endInput.closest('.ant-picker') as HTMLElement;
    expect(startPicker.querySelector('.ant-picker-clear')).toBeNull();
    expect(endPicker.querySelector('.ant-picker-clear')).toBeTruthy();
    fireEvent.change(startInput, { target: { value: '' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-tag-span').textContent).toContain(
      '2026-05-10 - 2026-05-20',
    );
    expect(
      (formRef.current?.getFieldValue('span') as dayjs.Dayjs[]).map((d) =>
        d.format('YYYY-MM-DD'),
      ),
    ).toEqual(['2026-05-10', '2026-05-20']);

    // 结束端点清除按钮清空后确认得到单边范围
    fireEvent.click(screen.getByTestId('compact-filter-tag-span'));
    const fields2 = (await screen.findByTestId(
      'compact-filter-range-fields',
    )) as HTMLElement;
    const endPicker2 = fields2.querySelectorAll('.ant-picker')[1];
    fireEvent.click(endPicker2.querySelector('.ant-picker-clear')!);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-tag-span').textContent).toContain(
      '≥ 2026-05-10',
    );

    // 字符串 id 只落在起始端
    fireEvent.click(screen.getByTestId('compact-filter-tag-plain'));
    const plainInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll('.ant-picker-input input'),
    ) as HTMLInputElement[];
    expect(plainInputs.map((input) => input.id)).toEqual(['plain-range', '']);
  });

  it('🪕 confirming a builtin range whose endpoints are objects neither rewrites the value nor fires onChange', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChange = vi.fn();
    const onOk = vi.fn();
    render(
      <CompactFilter
        formRef={formRef}
        initialValues={{ amount: [{ amount: 10 }, { amount: 20 }] }}
      >
        <CompactFilter.digitRange
          name="amount"
          label="金额"
          fieldProps={{ onChange, onOk }}
          formItemProps={{
            getValueProps: (val: unknown) =>
              Array.isArray(val)
                ? { value: [val[0]?.amount, val[1]?.amount] }
                : { value: undefined },
            normalize: (val: unknown) =>
              Array.isArray(val) &&
              (val[0] !== undefined || val[1] !== undefined)
                ? [{ amount: val[0] }, { amount: val[1] }]
                : undefined,
          }}
        />
      </CompactFilter>,
    );
    const before = formRef.current?.getFieldValue('amount');
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const inputs = (
      await screen.findByTestId('compact-filter-range-fields')
    ).querySelectorAll('input');
    expect(inputs[0].value).toBe('10');
    expect(inputs[1].value).toBe('20');

    // normalize 每次都重建对象数组：未修改确认时按内容比较，不写回、不通知
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('amount')).toBe(before);
    expect(onChange).not.toHaveBeenCalled();
    expect(onOk).not.toHaveBeenCalled();

    // 修改后确认仍正常提交重建后的对象数组
    fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
    const reopened = (
      await screen.findByTestId('compact-filter-range-fields')
    ).querySelectorAll('input');
    fireEvent.change(reopened[1], { target: { value: '30' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(formRef.current?.getFieldValue('amount')).toEqual([
      { amount: 10 },
      { amount: 30 },
    ]);
  });

  it('🪕 confirming a one-sided range without edits neither rewrites the value nor fires onChange', async () => {
    // 表单里的单边范围可能来自 initialValues / setFieldsValue / URL 回填，
    // 空端点是 null；面板草稿里的空端点是 undefined，两者都表示该端点为空
    const onChange = vi.fn();
    const onOk = vi.fn();
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter
        formRef={formRef}
        initialValues={{ span: [dayjs('2016-11-10'), null] }}
      >
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{ onChange, onOk }}
        />
      </CompactFilter>,
    );
    const stored = formRef.current?.getFieldValue('span');
    expect(stored).toEqual([dayjs('2016-11-10'), null]);

    fireEvent.click(await screen.findByTestId('compact-filter-tag-span'));
    const inputs = (
      await screen.findByTestId('compact-filter-range-fields')
    ).querySelectorAll('input');
    expect(inputs[0].value).toBe('2016-11-10');
    expect(inputs[1].value).toBe('');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    // 未修改：不把 null 端点改写成 undefined，也不触发回调
    expect(formRef.current?.getFieldValue('span')).toBe(stored);
    expect(onChange).not.toHaveBeenCalled();
    expect(onOk).not.toHaveBeenCalled();
  });

  it('🪕 removing the field being edited wins over its queued rollback', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onValuesChange = vi.fn();
    const { container } = render(
      <CompactFilter
        formRef={formRef}
        preserve={false}
        initialValues={{ a: 5 }}
        onValuesChange={onValuesChange}
      >
        <CompactFilter.digit name="a" label="A" />
      </CompactFilter>,
    );
    // 等隐藏区 light 字段的懒加载换装完成（换装会重置 preserve=false 的值）
    await waitFor(() =>
      expect(
        container.querySelectorAll(
          '[data-testid="compact-filter-hidden-fields"] .ant-pro-core-field-label',
        ).length,
      ).toBe(1),
    );
    const tail = container.querySelector(
      '.ant-pro-form-compact-filter-search input.ant-input',
    ) as HTMLInputElement;
    const value = () => formRef.current?.getFieldValue('a');

    // 1. 编辑期间 Tab 到空的尾部输入框按退格：字段被删除，排队的回滚不得把它写回来
    fireEvent.click(screen.getByTestId('compact-filter-tag-a'));
    const editor = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector('input') as HTMLInputElement;
    fireEvent.change(editor, { target: { value: '7' } });
    expect(value()).toBe(7);
    act(() => {
      tail.focus();
    });
    fireEvent.keyDown(tail, { key: 'Backspace' });
    await waitFor(() =>
      expect(screen.queryByTestId('compact-filter-tag-a')).toBeNull(),
    );
    await expectPanelClosed('compact-filter-panel');
    expect(value()).toBeUndefined();
    expect(onValuesChange).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ a: undefined }),
    );

    // 2. 仍在编辑时字段被移除（preserve 默认 true）：按移除逻辑保留原值，不受排队回滚影响
    const formRef2 = React.createRef<ProFormInstance>();
    const ui = (withA: boolean) => (
      <CompactFilter formRef={formRef2} initialValues={{ a: 5 }}>
        {withA ? <CompactFilter.digit name="a" label="A" /> : null}
      </CompactFilter>
    );
    const { rerender, container: container2 } = render(ui(true));
    await waitFor(() =>
      expect(
        container2.querySelectorAll(
          '[data-testid="compact-filter-hidden-fields"] .ant-pro-core-field-label',
        ).length,
      ).toBe(1),
    );
    fireEvent.click(screen.getByTestId('compact-filter-tag-a'));
    const editor2 = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector('input') as HTMLInputElement;
    fireEvent.change(editor2, { target: { value: '8' } });
    rerender(ui(false));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef2.current?.getFieldValue('a')).toBe(5);
  });

  it('🪕 schema range validates allowEmpty read through a getFieldProps function', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <BetaSchemaForm
        layoutType="CompactFilter"
        formRef={formRef}
        columns={[
          {
            title: '范围',
            dataIndex: 'span',
            valueType: 'dateRange',
            fieldProps: () => ({ allowEmpty: [false, true] }),
          },
        ]}
      />,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-span'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const [, endInput] = Array.from(
      fields.querySelectorAll('.ant-picker-input input'),
    ) as HTMLInputElement[];
    fireEvent.mouseDown(endInput);
    fireEvent.click(endInput);
    const endCell = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const cell = dropdowns
        .at(-1)
        ?.querySelector<HTMLElement>('td[title="2016-11-20"]');
      expect(cell).toBeTruthy();
      return cell!;
    });
    fireEvent.click(endCell);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    // 校验与清除按钮读同一份 fieldProps：函数形态同样不提交
    expect(screen.getByTestId('compact-filter-range-error')).toBeTruthy();
    expect(formRef.current?.getFieldValue('span')).toBeUndefined();
    await expectPanelOpen('compact-filter-panel');
  });

  it('🪕 confirming a newly added range without values still abandons it when allowEmpty is set', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChange = vi.fn();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{ allowEmpty: [false, true], onChange }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-span'));
    await screen.findByTestId('compact-filter-range-fields');

    // 两端都空表示放弃添加：allowEmpty 只约束非空范围，不能把面板卡在这里
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.queryByTestId('compact-filter-tag-span')).toBeNull();
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    expect(formRef.current?.getFieldValue('span')).toBeUndefined();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null, ['', '']);
  });

  it('🪕 builtin range rejects confirm when an endpoint forbidden by allowEmpty is still empty', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChange = vi.fn();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{ allowEmpty: [false, true], onChange }}
        />
      </CompactFilter>,
    );
    // 新建范围从空开始：清除按钮管不到这条路径
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-span'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const [, endInput] = Array.from(
      fields.querySelectorAll('.ant-picker-input input'),
    ) as HTMLInputElement[];
    fireEvent.mouseDown(endInput);
    fireEvent.click(endInput);
    const endCell = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const cell = dropdowns
        .at(-1)
        ?.querySelector<HTMLElement>('td[title="2016-11-20"]');
      expect(cell).toBeTruthy();
      return cell!;
    });
    fireEvent.click(endCell);

    // 起始端被显式禁止为空却还空着：不提交，面板保持打开并标出起始端
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelOpen('compact-filter-panel');
    expect(formRef.current?.getFieldValue('span')).toBeUndefined();
    expect(onChange).not.toHaveBeenCalled();
    const errorNode = screen.getByTestId('compact-filter-range-error');
    expect(errorNode.textContent).toContain('开始日期');
    const pickers = screen
      .getAllByTestId('compact-filter-range-fields')
      .at(-1)!
      .querySelectorAll('.ant-picker');
    expect(pickers[0].className).toContain('ant-picker-status-error');
    expect(pickers[1].className).not.toContain('ant-picker-status-error');

    // 补上起始日期后确认通过
    const startInput = pickers[0].querySelector('input') as HTMLInputElement;
    fireEvent.mouseDown(startInput);
    fireEvent.click(startInput);
    const startCell = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const cell = dropdowns
        .at(-1)
        ?.querySelector<HTMLElement>('td[title="2016-11-10"]');
      expect(cell).toBeTruthy();
      return cell!;
    });
    fireEvent.click(startCell);
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      (formRef.current?.getFieldValue('span') as dayjs.Dayjs[]).map((date) =>
        date.format('YYYY-MM-DD'),
      ),
    ).toEqual(['2016-11-10', '2016-11-20']);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('🪕 digit range rejected by allowEmpty marks the empty endpoint and explains why', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.digitRange
          name="amount"
          label="金额"
          fieldProps={{ allowEmpty: [false, true] }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-amount'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const inputs = Array.from(fields.querySelectorAll('input'));
    // 数字端点的空草稿是 undefined：序列化结果要与拒绝记录用同一口径，才能标红
    fireEvent.change(inputs[1], { target: { value: '20' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    expect(screen.getByTestId('compact-filter-range-error').textContent).toBe(
      '最小值不能为空',
    );
    expect(inputs[0].closest('.ant-input-number')?.className).toContain(
      'ant-input-number-status-error',
    );
    expect(formRef.current?.getFieldValue('amount')).toBeUndefined();

    // 补上起始端后提示消失；再次清空并确认则重新标出
    fireEvent.change(inputs[0], { target: { value: '10' } });
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    fireEvent.change(inputs[0], { target: { value: '' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    expect(screen.getByTestId('compact-filter-range-error').textContent).toBe(
      '最小值不能为空',
    );
    expect(inputs[0].closest('.ant-input-number')?.className).toContain(
      'ant-input-number-status-error',
    );

    // 把最大值也清掉后草稿双空：双空不违规，提示消失；再确认即放弃添加
    fireEvent.change(inputs[1], { target: { value: '' } });
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.queryByTestId('compact-filter-tag-amount')).toBeNull();
  });

  it('🪕 a rejected range confirm does not leak into the next editing session', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const ui = (withSpan: boolean) => (
      <CompactFilter formRef={formRef} initialValues={{ other: 'x' }}>
        <CompactFilter.text name="other" label="其他" />
        {withSpan ? (
          <CompactFilter.dateRange
            name="span"
            label="范围"
            fieldProps={{ allowEmpty: [false, true] }}
          />
        ) : null}
      </CompactFilter>
    );
    const { rerender } = render(ui(true));
    const openNewRange = async () => {
      fireEvent.click(await screen.findByTestId('compact-filter-add'));
      fireEvent.click(await screen.findByTestId('compact-filter-add-span'));
      return screen.findByTestId('compact-filter-range-fields');
    };
    const rejectWithOnlyEnd = async () => {
      const fields = await openNewRange();
      const endInput = fields.querySelectorAll('.ant-picker-input input')[1];
      fireEvent.mouseDown(endInput as HTMLInputElement);
      fireEvent.click(endInput as HTMLInputElement);
      const cell = await waitFor(() => {
        const dropdowns = Array.from(
          document.querySelectorAll<HTMLElement>(
            '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
          ),
        );
        const target = dropdowns
          .at(-1)
          ?.querySelector<HTMLElement>('td[title="2016-11-20"]');
        expect(target).toBeTruthy();
        return target!;
      });
      fireEvent.click(cell);
      fireEvent.click(screen.getByTestId('compact-filter-confirm'));
      expect(screen.getByTestId('compact-filter-range-error').textContent).toBe(
        '开始日期不能为空',
      );
    };
    const expectFreshPanel = async () => {
      await openNewRange();
      expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    };

    // 1. 框内清除按钮直接关面板（不经过 closePanel）：重开是新会话
    await rejectWithOnlyEnd();
    fireEvent.click(screen.getByTestId('compact-filter-clear'));
    await expectPanelClosed('compact-filter-panel');
    await expectFreshPanel();
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // 2. 编辑期间字段被移除后又加回：重开同样是新会话
    await rejectWithOnlyEnd();
    rerender(ui(false));
    await expectPanelClosed('compact-filter-panel');
    rerender(ui(true));
    await expectFreshPanel();
  });

  it('🪕 an external reset empties a rejected range draft and clears its hint', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChange = vi.fn();
    render(
      <CompactFilter formRef={formRef}>
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{ allowEmpty: [false, true], onChange }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-span'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const endInput = fields.querySelectorAll('.ant-picker-input input')[1];
    fireEvent.mouseDown(endInput as HTMLInputElement);
    fireEvent.click(endInput as HTMLInputElement);
    const cell = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const target = dropdowns
        .at(-1)
        ?.querySelector<HTMLElement>('td[title="2016-11-20"]');
      expect(target).toBeTruthy();
      return target!;
    });
    fireEvent.click(cell);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    expect(screen.getByTestId('compact-filter-range-error').textContent).toBe(
      '开始日期不能为空',
    );

    // 重置把草稿同步成双空：双空不违反 allowEmpty，提示随之消失
    act(() => {
      formRef.current?.resetFields();
    });
    await waitFor(() => {
      const inputs = Array.from(
        screen
          .getAllByTestId('compact-filter-range-fields')
          .at(-1)!
          .querySelectorAll('input'),
      );
      expect(inputs.map((input) => input.value)).toEqual(['', '']);
    });
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();

    // 再次确认即放弃添加：面板关闭、不留标签，并按空范围通知一次
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.queryByTestId('compact-filter-tag-span')).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null, ['', '']);
  });

  it('🪕 resetting an unrelated field keeps a rejected range draft and its hint', async () => {
    const formRef = React.createRef<ProFormInstance>();
    render(
      <CompactFilter formRef={formRef} initialValues={{ other: 'x' }}>
        <CompactFilter.text name="other" label="其他" />
        <CompactFilter.dateRange
          name="span"
          label="范围"
          fieldProps={{ allowEmpty: [false, true] }}
        />
      </CompactFilter>,
    );
    fireEvent.click(await screen.findByTestId('compact-filter-add'));
    fireEvent.click(await screen.findByTestId('compact-filter-add-span'));
    const fields = await screen.findByTestId('compact-filter-range-fields');
    const endInput = fields.querySelectorAll('.ant-picker-input input')[1];
    fireEvent.mouseDown(endInput as HTMLInputElement);
    fireEvent.click(endInput as HTMLInputElement);
    const cell = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const target = dropdowns
        .at(-1)
        ?.querySelector<HTMLElement>('td[title="2016-11-20"]');
      expect(target).toBeTruthy();
      return target!;
    });
    fireEvent.click(cell);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    expect(screen.getByTestId('compact-filter-range-error').textContent).toBe(
      '开始日期不能为空',
    );

    // 只重置无关字段不碰这份草稿：输入值和提示都保持原样
    act(() => {
      formRef.current?.resetFields(['other']);
    });
    expect(
      (
        screen
          .getAllByTestId('compact-filter-range-fields')
          .at(-1)!
          .querySelectorAll('input') as NodeListOf<HTMLInputElement>
      )[1].value,
    ).toBe('2016-11-20');
    expect(screen.getByTestId('compact-filter-range-error').textContent).toBe(
      '开始日期不能为空',
    );

    // 再次确认仍被拒绝：面板保持打开，值不写入
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelOpen('compact-filter-panel');
    expect(formRef.current?.getFieldValue('span')).toBeUndefined();
  });

  it('🪕 wrap suffix spacing follows the clear icon that is actually rendered under disabled/readonly', () => {
    const ui = (disabled: boolean, readonly: boolean, hideSearch: boolean) => (
      <CompactFilter
        overflow="wrap"
        disabled={disabled}
        readonly={readonly}
        submitter={hideSearch ? { submitButtonProps: false } : undefined}
      >
        <CompactFilter.input name="keyword" label="关键词" />
      </CompactFilter>
    );
    const hasWrapSuffixClass = (container: HTMLElement) =>
      !!container.querySelector(
        '.ant-pro-form-compact-filter-search-wrap-has-suffix',
      );
    const nativeClearHidden = (container: HTMLElement) =>
      !!container.querySelector('.ant-input-clear-icon-hidden');

    // 1. 带搜索按钮：尾部输入后由 antd 原生 allowClear 图标承担清除
    const { container, rerender } = render(ui(false, false, false));
    const tail = container.querySelector(
      '.ant-pro-form-compact-filter-search input',
    ) as HTMLInputElement;
    fireEvent.change(tail, { target: { value: 'abc' } });
    expect(hasWrapSuffixClass(container)).toBe(true);
    expect(nativeClearHidden(container)).toBe(false);

    // disabled / readonly 下原生图标隐藏：suffix 无可见内容，不再预留留白
    rerender(ui(true, false, false));
    expect(hasWrapSuffixClass(container)).toBe(false);
    expect(nativeClearHidden(container)).toBe(true);
    rerender(ui(false, true, false));
    expect(hasWrapSuffixClass(container)).toBe(false);
    expect(nativeClearHidden(container)).toBe(true);

    // 恢复可用后图标重新出现，留白恢复
    rerender(ui(false, false, false));
    expect(hasWrapSuffixClass(container)).toBe(true);
    expect(nativeClearHidden(container)).toBe(false);
  });

  it('🪕 builtin dateRange adapts onPanelChange for controlled pickerValue on both start and end pickers', async () => {
    const onPanelChangeSpy = vi.fn();

    const ControlledRangeDemo: React.FC = () => {
      const [pickerValue, setPickerValue] = React.useState<
        [dayjs.Dayjs, dayjs.Dayjs]
      >([dayjs('2026-03-01'), dayjs('2026-04-01')]);
      return (
        <CompactFilter defaultActiveFields={['createdAt']}>
          <CompactFilter.dateRange
            name="createdAt"
            label="创建时间"
            fieldProps={{
              pickerValue,
              onPanelChange: (
                values: [dayjs.Dayjs | null, dayjs.Dayjs | null],
                modes: [string, string],
              ) => {
                onPanelChangeSpy(values, modes);
                setPickerValue([
                  values[0] ?? pickerValue[0],
                  values[1] ?? pickerValue[1],
                ]);
              },
            }}
          />
        </CompactFilter>
      );
    };

    render(<ControlledRangeDemo />);

    fireEvent.click(await screen.findByTestId('compact-filter-tag-createdAt'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs = Array.from(
      rangeFields.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(inputs).toHaveLength(2);

    // 打开开始日期面板并点下一月：onPanelChange 应收到 RangePicker 元组并更新受控 pickerValue
    fireEvent.mouseDown(inputs[0]);
    fireEvent.click(inputs[0]);
    const startNextBtn = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-header-next-btn',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    fireEvent.click(startNextBtn);
    await waitFor(() => {
      expect(onPanelChangeSpy).toHaveBeenCalledTimes(1);
    });
    const [firstVals, firstModes] = onPanelChangeSpy.mock.calls[0] as [
      [dayjs.Dayjs | null, dayjs.Dayjs | null],
      [string, string],
    ];
    expect(firstVals[0]?.format('YYYY-MM')).toBe('2026-04');
    expect(firstVals[1]?.format('YYYY-MM')).toBe('2026-04');
    expect(firstModes).toEqual(['date', 'date']);

    // 切换到结束日期面板并点下一月：第二个元素更新为 2026-05，第一个元素保持 2026-04
    fireEvent.mouseDown(inputs[1]);
    fireEvent.click(inputs[1]);
    await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      expect(dropdowns.length).toBeGreaterThan(0);
    });
    const visibleDropdowns = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
      ),
    );
    const endNextBtn = visibleDropdowns[
      visibleDropdowns.length - 1
    ].querySelector<HTMLButtonElement>('.ant-picker-header-next-btn')!;
    fireEvent.click(endNextBtn);
    await waitFor(() => {
      expect(onPanelChangeSpy).toHaveBeenCalledTimes(2);
    });
    const [secondVals, secondModes] = onPanelChangeSpy.mock.calls[1] as [
      [dayjs.Dayjs | null, dayjs.Dayjs | null],
      [string, string],
    ];
    expect(secondVals[0]?.format('YYYY-MM')).toBe('2026-04');
    expect(secondVals[1]?.format('YYYY-MM')).toBe('2026-05');
    expect(secondModes).toEqual(['date', 'date']);
  });

  it('🪕 builtin range confirm invokes field normalize for both value and clear paths', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChangeSpy = vi.fn();
    const normalizeSpy = vi.fn((val: unknown) => {
      if (Array.isArray(val)) {
        const start =
          typeof val[0] === 'number' ? Math.min(val[0], 100) : val[0];
        return val[1] === undefined ? [start] : [start, val[1]];
      }
      return val;
    });

    render(
      <CompactFilter formRef={formRef} defaultActiveFields={['amount']}>
        <CompactFilter.digitRange
          name="amount"
          label="金额"
          normalize={normalizeSpy}
          fieldProps={{ onChange: onChangeSpy }}
        />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs = Array.from(
      rangeFields.querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.change(inputs[0], { target: { value: '200' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    expect(normalizeSpy).toHaveBeenCalledTimes(1);
    expect(formRef.current?.getFieldValue('amount')).toEqual([100]);
    expect(onChangeSpy).toHaveBeenLastCalledWith([100]);
    expect(
      screen.getByTestId('compact-filter-tag-amount').textContent,
    ).toContain('100');

    // 清空后确认：同样经过 normalize 契约
    fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
    const rangeFields2 = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs2 = Array.from(
      rangeFields2.querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.change(inputs2[0], { target: { value: '' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    expect(normalizeSpy).toHaveBeenCalledTimes(2);
    expect(normalizeSpy).toHaveBeenLastCalledWith(
      undefined,
      [100],
      expect.any(Object),
    );
    expect(formRef.current?.getFieldValue('amount')).toBeUndefined();
    expect(onChangeSpy).toHaveBeenLastCalledWith(undefined);
  });

  it('🪕 opening textarea generic panel preserves latest form value when preserve={false} for both helper and schema', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const schemaFormRef = React.createRef<ProFormInstance>();
    render(
      <>
        <CompactFilter
          formRef={formRef}
          preserve={false}
          initialValues={{ remark: 'initial' }}
        >
          <CompactFilter.textArea name="remark" label="备注" />
        </CompactFilter>
        <BetaSchemaForm
          layoutType="CompactFilter"
          formRef={schemaFormRef}
          preserve={false}
          initialValues={{ schemaNote: 'schema-init' }}
          columns={[
            {
              title: '说明',
              dataIndex: 'schemaNote',
              valueType: 'textarea',
            },
          ]}
        />
      </>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
      expect(schemaFormRef.current).toBeTruthy();
    });
    act(() => {
      formRef.current?.setFieldsValue({ remark: 'latest' });
      schemaFormRef.current?.setFieldsValue({ schemaNote: 'schema-latest' });
    });

    // 1. CompactFilter.textArea helper
    fireEvent.click(await screen.findByTestId('compact-filter-tag-remark'));
    const panel1 = await screen.findByTestId('compact-filter-panel');
    const ta1 = panel1.querySelector('textarea') as HTMLTextAreaElement;
    expect(ta1.value).toBe('latest');
    expect(formRef.current?.getFieldValue('remark')).toBe('latest');
    fireEvent.change(ta1, { target: { value: 'updated-remark' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('remark')).toBe('updated-remark');

    // 2. BetaSchemaForm valueType="textarea"
    fireEvent.click(await screen.findByTestId('compact-filter-tag-schemaNote'));
    const panel2 = await screen.findByTestId('compact-filter-panel');
    const ta2 = panel2.querySelector('textarea') as HTMLTextAreaElement;
    expect(ta2.value).toBe('schema-latest');
    expect(schemaFormRef.current?.getFieldValue('schemaNote')).toBe(
      'schema-latest',
    );
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');
    expect(schemaFormRef.current?.getFieldValue('schemaNote')).toBe(
      'schema-latest',
    );
  });

  it('🪕 adapts onPickerValueChange tuples, falls back to English range labels for non-zh locales, keeps Dayjs in dateRange onChange under string normalize, and ignores repeated Backspace', async () => {
    const onPickerValueChangeSpy = vi.fn();
    const dateOnChangeSpy = vi.fn();
    const formRef = React.createRef<ProFormInstance>();

    const { container } = render(
      <ProConfigProvider intl={{ ...enUSIntl, locale: 'ja-JP' }}>
        <CompactFilter
          formRef={formRef}
          defaultActiveFields={['amount', 'createdAt', 'period']}
          initialValues={{
            createdAt: [dayjs('2026-03-01'), dayjs('2026-03-05')],
          }}
        >
          <CompactFilter.digitRange name="amount" label="Amount" />
          <CompactFilter.dateTimeRange name="period" label="Period" />
          <CompactFilter.dateRange
            name="createdAt"
            label="Created"
            normalize={(val: unknown) =>
              Array.isArray(val)
                ? val.map((item) =>
                    item && typeof (item as dayjs.Dayjs).format === 'function'
                      ? (item as dayjs.Dayjs).format('YYYY-MM-DD')
                      : item,
                  )
                : val
            }
            fieldProps={{
              onPickerValueChange: onPickerValueChangeSpy,
              onChange: (
                dates: [dayjs.Dayjs | null, dayjs.Dayjs | null] | null,
                dateStrings: [string, string],
              ) => {
                // 日期范围回调契约保证 dates 为 Dayjs 对象而非字符串，避免 dates[0].format 抛错
                const formatted = dates?.map((d) =>
                  d ? d.format('YYYY-MM-DD') : '',
                );
                dateOnChangeSpy(formatted, dateStrings);
              },
            }}
          />
          <CompactFilter.input name="keyword" label="Keyword" />
        </CompactFilter>
      </ProConfigProvider>,
    );

    // 1. 非中文（如 ja-JP）下 digitRange 与 dateTimeRange 回退到英文标签，而非中文
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const amountFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    expect(amountFields.textContent).toContain('Min');
    expect(amountFields.textContent).toContain('Max');
    expect(amountFields.textContent).not.toContain('最小值');
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    fireEvent.click(await screen.findByTestId('compact-filter-tag-period'));
    const periodFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    expect(periodFields.textContent).toContain('Start time');
    expect(periodFields.textContent).toContain('End time');
    expect(periodFields.textContent).not.toContain('开始时间');
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // 2. onPickerValueChange 适配 RangePicker 元组与 range/mode 参数
    fireEvent.click(await screen.findByTestId('compact-filter-tag-createdAt'));
    const dateFields = await screen.findByTestId('compact-filter-range-fields');
    const dateInputs = Array.from(
      dateFields.querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.mouseDown(dateInputs[0]);
    fireEvent.click(dateInputs[0]);
    const nextBtn = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-header-next-btn',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    onPickerValueChangeSpy.mockClear();
    fireEvent.click(nextBtn);
    await waitFor(() => {
      expect(onPickerValueChangeSpy).toHaveBeenCalled();
    });
    const [pvDates, pvInfo] = onPickerValueChangeSpy.mock.calls.at(-1) as [
      [dayjs.Dayjs, dayjs.Dayjs],
      { source: string; range: string; mode: [string, string] },
    ];
    expect(Array.isArray(pvDates)).toBe(true);
    expect(pvDates).toHaveLength(2);
    expect(pvDates[0].format('YYYY-MM')).toBe('2026-04');
    expect(pvInfo.range).toBe('start');
    expect(pvInfo.mode).toEqual(['date', 'date']);

    // 3. dateRange normalize 返回字符串数组时，表单存字符串，fieldProps.onChange 仍收到 Dayjs 元组
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('createdAt')).toEqual([
      '2026-03-01',
      '2026-03-05',
    ]);
    expect(dateOnChangeSpy).toHaveBeenLastCalledWith(
      ['2026-03-01', '2026-03-05'],
      ['2026-03-01', '2026-03-05'],
    );

    // 4. 长按 Backspace（repeat=true）在空输入下不删前缀与已有标签；重新按下（repeat=false）才删除
    const tailInput = container.querySelector<HTMLInputElement>(
      '.ant-pro-form-compact-filter-search input',
    )!;
    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-keyword'));
    expect(screen.getByTestId('compact-filter-pending-keyword')).toBeTruthy();

    fireEvent.keyDown(tailInput, { key: 'Backspace', repeat: true });
    expect(screen.getByTestId('compact-filter-pending-keyword')).toBeTruthy();
    expect(screen.getByTestId('compact-filter-tag-period')).toBeTruthy();

    fireEvent.keyDown(tailInput, { key: 'Backspace', repeat: false });
    expect(screen.queryByTestId('compact-filter-pending-keyword')).toBeNull();

    fireEvent.keyDown(tailInput, { key: 'Backspace', repeat: true });
    expect(screen.getByTestId('compact-filter-tag-period')).toBeTruthy();

    fireEvent.keyDown(tailInput, { key: 'Backspace', repeat: false });
    expect(screen.queryByTestId('compact-filter-tag-period')).toBeNull();
  });

  it('🪕 timeRange forwards adapted onPickerValueChange tuples with time modes for both TimePickers', async () => {
    const onPickerValueChangeSpy = vi.fn();
    const cellRenderSpy = vi.fn(
      (_current: unknown, info: { originNode: React.ReactNode }) =>
        info.originNode,
    );

    render(
      <CompactFilter
        defaultActiveFields={['period']}
        initialValues={{
          period: [dayjs('2026-03-01 09:00:00'), dayjs('2026-03-01 18:00:00')],
        }}
      >
        <CompactFilter.timeRange
          name="period"
          label="营业时段"
          fieldProps={{
            onPickerValueChange: onPickerValueChangeSpy,
            cellRender: cellRenderSpy,
          }}
        />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-tag-period'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs = Array.from(
      rangeFields.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(inputs).toHaveLength(2);

    // 打开开始时间并点选小时：应触发 onPickerValueChange 并携带日期元组与 ['time', 'time']
    fireEvent.mouseDown(inputs[0]);
    fireEvent.click(inputs[0]);
    const startHourCell = await waitFor(() => {
      const cells = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-time-panel-column:first-child .ant-picker-time-panel-cell-inner',
        ),
      );
      const cell = cells.find((el) => el.textContent === '10');
      expect(cell).toBeTruthy();
      return cell!;
    });
    onPickerValueChangeSpy.mockClear();
    fireEvent.click(startHourCell);
    await waitFor(() => {
      expect(onPickerValueChangeSpy).toHaveBeenCalled();
    });
    const [startDates, startInfo] = onPickerValueChangeSpy.mock.calls.at(
      -1,
    ) as [
      [dayjs.Dayjs, dayjs.Dayjs],
      { source: string; range: string; mode: [string, string] },
    ];
    expect(Array.isArray(startDates)).toBe(true);
    expect(startDates).toHaveLength(2);
    expect(startInfo.range).toBe('start');
    expect(startInfo.mode).toEqual(['time', 'time']);
    expect(cellRenderSpy).toHaveBeenCalled();

    const startOkBtn = document.querySelector<HTMLButtonElement>(
      '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-ok button',
    );
    if (startOkBtn) fireEvent.click(startOkBtn);

    // 打开结束时间并点选小时：range 为 'end'，mode 仍为 ['time', 'time']
    fireEvent.mouseDown(inputs[1]);
    fireEvent.click(inputs[1]);
    const endHourCell = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const lastDropdown = dropdowns.at(-1);
      const cells = Array.from(
        lastDropdown?.querySelectorAll<HTMLElement>(
          '.ant-picker-time-panel-column:first-child .ant-picker-time-panel-cell-inner',
        ) ?? [],
      );
      const cell = cells.find((el) => el.textContent === '20');
      expect(cell).toBeTruthy();
      return cell!;
    });
    onPickerValueChangeSpy.mockClear();
    fireEvent.click(endHourCell);
    await waitFor(() => {
      expect(onPickerValueChangeSpy).toHaveBeenCalled();
    });
    const [endDates, endInfo] = onPickerValueChangeSpy.mock.calls.at(-1) as [
      [dayjs.Dayjs, dayjs.Dayjs],
      { source: string; range: string; mode: [string, string] },
    ];
    expect(Array.isArray(endDates)).toBe(true);
    expect(endDates).toHaveLength(2);
    expect(endInfo.range).toBe('end');
    expect(endInfo.mode).toEqual(['time', 'time']);
  });

  it('🪕 dateRange onPanelChange and onPickerValueChange read live other-side panel mode without parent rerender', async () => {
    const onPanelChangeSpy = vi.fn();
    const onPickerValueChangeSpy = vi.fn();

    render(
      <CompactFilter
        defaultActiveFields={['createdAt']}
        initialValues={{
          createdAt: [dayjs('2026-03-01'), dayjs('2026-04-01')],
        }}
      >
        <CompactFilter.dateRange
          name="createdAt"
          label="创建时间"
          fieldProps={{
            onPanelChange: onPanelChangeSpy,
            onPickerValueChange: onPickerValueChangeSpy,
          }}
        />
      </CompactFilter>,
    );

    fireEvent.click(await screen.findByTestId('compact-filter-tag-createdAt'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs = Array.from(
      rangeFields.querySelectorAll<HTMLInputElement>('input'),
    );

    // 1. 开始端切到年份面板（父组件未重渲染）
    fireEvent.mouseDown(inputs[0]);
    fireEvent.click(inputs[0]);
    const yearBtn = await waitFor(() => {
      const btn = document.querySelector<HTMLButtonElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-year-btn',
      );
      expect(btn).toBeTruthy();
      return btn!;
    });
    fireEvent.click(yearBtn);
    await waitFor(() => {
      expect(onPanelChangeSpy).toHaveBeenCalled();
    });
    expect(onPanelChangeSpy.mock.calls.at(-1)?.[1]).toEqual(['year', 'date']);

    // 2. 不触发父组件重渲染，直接操作结束端翻月：应读取到开始端最新的 'year' 模式
    fireEvent.mouseDown(inputs[1]);
    fireEvent.click(inputs[1]);
    const endNextBtn = await waitFor(() => {
      const dropdowns = Array.from(
        document.querySelectorAll<HTMLElement>(
          '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
        ),
      );
      const btn = dropdowns
        .at(-1)
        ?.querySelector<HTMLButtonElement>('.ant-picker-header-next-btn');
      expect(btn).toBeTruthy();
      return btn!;
    });
    onPanelChangeSpy.mockClear();
    onPickerValueChangeSpy.mockClear();
    fireEvent.click(endNextBtn);
    await waitFor(() => {
      expect(onPanelChangeSpy).toHaveBeenCalled();
      expect(onPickerValueChangeSpy).toHaveBeenCalled();
    });
    expect(onPanelChangeSpy.mock.calls.at(-1)?.[1]).toEqual(['year', 'date']);
    const [, endPvInfo] = onPickerValueChangeSpy.mock.calls.at(-1) as [
      [dayjs.Dayjs, dayjs.Dayjs],
      { range: string; mode: [string, string] },
    ];
    expect(endPvInfo.range).toBe('end');
    expect(endPvInfo.mode).toEqual(['year', 'date']);
  });

  it('🪕 invalidating pending text prefix via disabled toggle or dynamic field removal cancels its draft instead of writing to another field', async () => {
    const onFinish = vi.fn();

    const renderFilter = (opts: {
      disabled?: boolean;
      includeB?: boolean;
      disableB?: boolean;
    }) => (
      <CompactFilter disabled={opts.disabled} onFinish={onFinish}>
        <CompactFilter.input name="a" label="字段A" />
        {opts.includeB !== false ? (
          <CompactFilter.input
            name="b"
            label="字段B"
            fieldProps={{ disabled: opts.disableB }}
          />
        ) : null}
      </CompactFilter>
    );

    const { container, rerender } = render(renderFilter({}));
    const getTailInput = () =>
      container.querySelector<HTMLInputElement>(
        '.ant-pro-form-compact-filter-search input',
      )!;

    // 1. 选 B 并输入草稿 -> 禁用再恢复启用 -> 草稿应已取消，回车不会误写到 A
    fireEvent.click(getTailInput());
    fireEvent.click(await screen.findByTestId('compact-filter-add-b'));
    expect(screen.getByTestId('compact-filter-pending-b')).toBeTruthy();
    fireEvent.change(getTailInput(), { target: { value: 'for-B' } });

    rerender(renderFilter({ disabled: true }));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-pending-b')).toBeNull();
      expect(getTailInput().value).toBe('');
    });

    rerender(renderFilter({ disabled: false }));
    fireEvent.keyDown(getTailInput(), { key: 'Enter' });
    fireEvent.keyUp(getTailInput(), { key: 'Enter' });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(onFinish).toHaveBeenLastCalledWith({});
    expect(screen.queryByTestId('compact-filter-tag-a')).toBeNull();

    // 2. 选 B 并输入草稿 -> 动态移除字段 B -> 草稿取消，回车不误写到 A
    onFinish.mockClear();
    fireEvent.click(getTailInput());
    fireEvent.click(await screen.findByTestId('compact-filter-add-b'));
    fireEvent.change(getTailInput(), { target: { value: 'for-B-removed' } });
    rerender(renderFilter({ includeB: false }));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-pending-b')).toBeNull();
      expect(getTailInput().value).toBe('');
    });
    fireEvent.keyDown(getTailInput(), { key: 'Enter' });
    fireEvent.keyUp(getTailInput(), { key: 'Enter' });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(onFinish).toHaveBeenLastCalledWith({});
    expect(screen.queryByTestId('compact-filter-tag-a')).toBeNull();

    // 3. 选 B 并输入草稿 -> 动态禁用字段 B -> 草稿同步取消，回车不误写到 A
    onFinish.mockClear();
    rerender(renderFilter({ includeB: true, disableB: false }));
    fireEvent.click(getTailInput());
    fireEvent.click(await screen.findByTestId('compact-filter-add-b'));
    fireEvent.change(getTailInput(), { target: { value: 'for-B-locked' } });
    rerender(renderFilter({ includeB: true, disableB: true }));
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-pending-b')).toBeNull();
      expect(getTailInput().value).toBe('');
    });
    fireEvent.keyDown(getTailInput(), { key: 'Enter' });
    fireEvent.keyUp(getTailInput(), { key: 'Enter' });
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(onFinish).toHaveBeenLastCalledWith({});
    expect(screen.queryByTestId('compact-filter-tag-a')).toBeNull();
  });

  it('🪕 covers pending prefix interactions, external reset sync on open editors, function popoverProps.styles, and range edge paths', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onFinish = vi.fn();

    const { container } = render(
      <CompactFilter
        formRef={formRef}
        defaultActiveFields={['keyword']}
        initialValues={{
          keyword: 'init-kw',
          amount: [10, 20],
          monthSpan: [dayjs('2026-02-01'), dayjs('2026-05-01')],
          quarterSpan: [dayjs('2026-01-01'), dayjs('2026-07-01')],
          yearSpan: [dayjs('2025-01-01'), dayjs('2027-01-01')],
        }}
        popoverProps={{
          styles: () => ({ container: { borderRadius: 12 } }),
        }}
        onFinish={onFinish}
      >
        <CompactFilter.input name="keyword" label="关键词" />
        <CompactFilter.input name="note" label="备注" />
        <CompactFilter.digitRange
          name="amount"
          label="金额"
          normalize={(val: unknown) => (val === undefined ? [] : val)}
        />
        <CompactFilter.monthRange name="monthSpan" label="月份" />
        <CompactFilter.quarterRange name="quarterSpan" label="季度" />
        <CompactFilter.yearRange name="yearSpan" label="年份" />
      </CompactFilter>,
    );

    const tailInput = container.querySelector<HTMLInputElement>(
      '.ant-pro-form-compact-filter-search input',
    )!;

    // 1. popoverProps.styles 函数形态：菜单态归零 padding 且合并自定义 container 样式
    fireEvent.click(tailInput);
    const addPanel = await screen.findByTestId('compact-filter-add-panel');
    const addContainer = addPanel.closest(
      '.ant-popover-container',
    ) as HTMLElement;
    expect(addContainer.style.padding).toBe('0px');
    expect(addContainer.style.borderRadius).toBe('12px');

    // 2. 选中前缀后：点击前缀保持聚焦、空输入回车退出前缀不查询、再选后点搜索按钮退出并查询
    fireEvent.click(screen.getByTestId('compact-filter-add-note'));
    const pendingEl = screen.getByTestId('compact-filter-pending-note');
    fireEvent.mouseDown(pendingEl);
    fireEvent.click(pendingEl);
    fireEvent.keyDown(tailInput, { key: 'Enter' });
    expect(screen.queryByTestId('compact-filter-pending-note')).toBeNull();
    expect(onFinish).not.toHaveBeenCalled();

    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-note'));
    fireEvent.click(
      container.querySelector('.ant-input-search-btn') as HTMLElement,
    );
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId('compact-filter-pending-note')).toBeNull();

    // 3. 前缀存在时点标签会取消前缀并打开标签编辑；再次点击同一标签关闭；键盘 Enter 打开
    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-note'));
    expect(screen.getByTestId('compact-filter-pending-note')).toBeTruthy();
    const kwTag = screen.getByTestId('compact-filter-tag-keyword');
    fireEvent.click(kwTag);
    expect(screen.queryByTestId('compact-filter-pending-note')).toBeNull();
    const textInput = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector('input') as HTMLInputElement;
    expect(textInput.value).toBe('init-kw');

    // 外部 resetFields 命中正在编辑的文本面板：同步草稿
    fireEvent.change(textInput, { target: { value: 'draft-kw' } });
    act(() => {
      formRef.current?.resetFields(['keyword']);
    });
    await waitFor(() => {
      expect(textInput.value).toBe('init-kw');
    });

    // 清空钉住的 defaultActiveFields 文本字段：保留标签但值为 undefined
    fireEvent.change(textInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.getByTestId('compact-filter-tag-keyword')).toBeTruthy();
    expect(formRef.current?.getFieldValue('keyword')).toBeUndefined();

    // 键盘 Enter 打开标签面板，再次点同标签关闭
    fireEvent.keyDown(kwTag, { key: 'Enter' });
    await screen.findByTestId('compact-filter-panel');
    fireEvent.click(kwTag);
    await expectPanelClosed('compact-filter-panel');

    // 4. 外部 resetFields 命中正在编辑的内置范围面板；清空后 normalize 返回 [] 时移除非钉住标签
    fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const rangeInputs = Array.from(
      rangeFields.querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.change(rangeInputs[0], { target: { value: '99' } });
    act(() => {
      formRef.current?.resetFields(['amount']);
    });
    await waitFor(() => {
      expect(rangeInputs[0].value).toBe('10');
    });
    fireEvent.change(rangeInputs[0], { target: { value: '' } });
    fireEvent.change(rangeInputs[1], { target: { value: '' } });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.queryByTestId('compact-filter-tag-amount')).toBeNull();
    expect(formRef.current?.getFieldValue('amount')).toEqual([]);

    // 5. compareDateByUnit 覆盖 month / quarter / year 单位比较
    expect(
      compareDateByUnit(dayjs('2026-02-28'), dayjs('2026-02-01'), 'month'),
    ).toBe(0);
    expect(
      compareDateByUnit(dayjs('2026-03-01'), dayjs('2026-01-15'), 'quarter'),
    ).toBe(0);
    expect(
      compareDateByUnit(dayjs('2026-12-31'), dayjs('2026-01-01'), 'year'),
    ).toBe(0);
  });

  it('🪕 builtin ranges render presets, forward onCalendarChange tuples, and notify onOk on confirm', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const dateCalendarSpy = vi.fn();
    const dateOkSpy = vi.fn();
    const lockedCalendarSpy = vi.fn();
    const timeCalendarSpy = vi.fn();
    const timeOkSpy = vi.fn();

    render(
      <CompactFilter
        formRef={formRef}
        defaultActiveFields={['dateSpan', 'lockedSpan', 'timeSpan']}
        initialValues={{
          lockedSpan: [dayjs('2026-01-01'), dayjs('2026-01-05')],
        }}
      >
        <CompactFilter.dateRange
          name="dateSpan"
          label="日期范围"
          fieldProps={{
            presets: [
              {
                label: '固定7天',
                value: [dayjs('2026-04-01'), dayjs('2026-04-07')],
              },
              {
                label: <span>函数预设</span>,
                value: () => [dayjs('2026-05-01'), dayjs('2026-05-10')],
              },
            ],
            onCalendarChange: dateCalendarSpy,
            onOk: dateOkSpy,
          }}
        />
        <CompactFilter.dateRange
          name="lockedSpan"
          label="锁起日期"
          fieldProps={{
            disabled: [true, false],
            presets: [
              {
                label: '改结束',
                value: [dayjs('2026-02-01'), dayjs('2026-02-15')],
              },
            ],
            onCalendarChange: lockedCalendarSpy,
          }}
        />
        <CompactFilter.timeRange
          name="timeSpan"
          label="时间段"
          fieldProps={{
            presets: [
              {
                label: '上午',
                value: [
                  dayjs('2026-04-01 09:00:00'),
                  dayjs('2026-04-01 12:00:00'),
                ],
              },
            ],
            onCalendarChange: timeCalendarSpy,
            onOk: timeOkSpy,
          }}
        />
      </CompactFilter>,
    );

    // 1. dateRange：预设渲染、点击预设更新草稿并触发 onCalendarChange、确认触发 onOk 元组
    fireEvent.click(screen.getByTestId('compact-filter-tag-dateSpan'));
    const presetsEl = await screen.findByTestId('compact-filter-range-presets');
    expect(presetsEl.querySelectorAll('button')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: '固定7天' }));

    const dateInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    expect(dateInputs[0].value).toBe('2026-04-01');
    expect(dateInputs[1].value).toBe('2026-04-07');
    expect(dateCalendarSpy).toHaveBeenCalledTimes(1);
    const [presetDates, presetStrs, presetInfo] = dateCalendarSpy.mock
      .calls[0] as [
      [dayjs.Dayjs | null, dayjs.Dayjs | null],
      [string, string],
      { range: string },
    ];
    expect(presetDates[0]?.format('YYYY-MM-DD')).toBe('2026-04-01');
    expect(presetDates[1]?.format('YYYY-MM-DD')).toBe('2026-04-07');
    expect(presetStrs).toEqual(['2026-04-01', '2026-04-07']);
    expect(presetInfo).toEqual({ range: 'start' });

    // 函数预设同样生效
    fireEvent.click(screen.getByRole('button', { name: '函数预设' }));
    expect(dateInputs[0].value).toBe('2026-05-01');
    expect(dateInputs[1].value).toBe('2026-05-10');

    // 手动选结束日期触发 onCalendarChange（range: 'end'）
    dateCalendarSpy.mockClear();
    fireEvent.mouseDown(dateInputs[1]);
    fireEvent.click(dateInputs[1]);
    const endCell = await waitFor(() => {
      const cell = document.querySelector<HTMLElement>(
        '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) td[title="2026-05-12"]',
      );
      expect(cell).toBeTruthy();
      return cell!;
    });
    fireEvent.click(endCell);
    await waitFor(() => {
      expect(dateCalendarSpy).toHaveBeenCalledTimes(1);
    });
    const [, endCalStrs, endCalInfo] = dateCalendarSpy.mock.calls[0] as [
      [dayjs.Dayjs | null, dayjs.Dayjs | null],
      [string, string],
      { range: string },
    ];
    expect(endCalStrs).toEqual(['2026-05-01', '2026-05-12']);
    expect(endCalInfo).toEqual({ range: 'end' });

    // 点确定：通知 onOk 范围元组（非单端点）
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(dateOkSpy).toHaveBeenCalledTimes(1);
    const [okTuple] = dateOkSpy.mock.calls[0] as [
      [dayjs.Dayjs | null, dayjs.Dayjs | null],
    ];
    expect(Array.isArray(okTuple)).toBe(true);
    expect(okTuple[0]?.format('YYYY-MM-DD')).toBe('2026-05-01');
    expect(okTuple[1]?.format('YYYY-MM-DD')).toBe('2026-05-12');

    // 2. disabled=[true, false]：点预设保留锁定起点，仅更新终点并报告 range='end'
    fireEvent.click(screen.getByTestId('compact-filter-tag-lockedSpan'));
    await screen.findByTestId('compact-filter-range-presets');
    fireEvent.click(screen.getByRole('button', { name: '改结束' }));
    const lockedInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    expect(lockedInputs[0].value).toBe('2026-01-01');
    expect(lockedInputs[1].value).toBe('2026-02-15');
    expect(lockedCalendarSpy).toHaveBeenLastCalledWith(
      expect.any(Array),
      ['2026-01-01', '2026-02-15'],
      { range: 'end' },
    );
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // 3. timeRange：预设、单端选择 onCalendarChange、确认及清空确认的 onOk 元组
    fireEvent.click(screen.getByTestId('compact-filter-tag-timeSpan'));
    await screen.findByTestId('compact-filter-range-presets');
    fireEvent.click(screen.getByRole('button', { name: '上午' }));
    const timeInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    expect(timeInputs[0].value).toBe('09:00:00');
    expect(timeInputs[1].value).toBe('12:00:00');
    expect(timeCalendarSpy).toHaveBeenCalledTimes(1);
    expect(timeCalendarSpy.mock.calls[0]?.[1]).toEqual([
      '09:00:00',
      '12:00:00',
    ]);

    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(timeOkSpy).toHaveBeenCalledTimes(1);
    const [timeOkTuple] = timeOkSpy.mock.calls[0] as [
      [dayjs.Dayjs | null, dayjs.Dayjs | null],
    ];
    expect(timeOkTuple[0]?.format('HH:mm:ss')).toBe('09:00:00');
    expect(timeOkTuple[1]?.format('HH:mm:ss')).toBe('12:00:00');

    // 清空两个时间端点再确认 -> onOk 收到 [null, null]
    timeOkSpy.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-tag-timeSpan'));
    const timeRangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const clearBtns = Array.from(
      timeRangeFields.querySelectorAll<HTMLElement>('.ant-picker-clear'),
    );
    clearBtns.forEach((btn) => {
      fireEvent.click(btn);
    });
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(timeOkSpy).toHaveBeenCalledWith([null, null]);
  });

  it('🪕 builtin range preserves getValueProps mapping across open, direct confirm, tag display, and external resetFields', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onChangeSpy = vi.fn();

    render(
      <CompactFilter
        formRef={formRef}
        initialValues={{
          price: { min: 10, max: 20 },
        }}
      >
        <CompactFilter.digitRange
          name="price"
          label="价格"
          fieldProps={{ onChange: onChangeSpy }}
          formItemProps={{
            getValueProps: (val: unknown) => {
              if (
                val &&
                typeof val === 'object' &&
                ('min' in val || 'max' in val)
              ) {
                const pair = val as { min?: number; max?: number };
                return { value: [pair.min, pair.max] };
              }
              return { value: undefined };
            },
            normalize: (val: unknown) => {
              if (
                Array.isArray(val) &&
                (val[0] !== undefined || val[1] !== undefined)
              ) {
                return { min: val[0], max: val[1] };
              }
              return undefined;
            },
          }}
        />
      </CompactFilter>,
    );

    // 初始标签经 getValueProps 正确格式化为 10 - 20
    const priceTag = screen.getByTestId('compact-filter-tag-price');
    expect(priceTag.textContent).toContain('10 - 20');

    // 打开面板应预填 [10, 20]，直接确认保留 { min: 10, max: 20 } 而不是清空
    fireEvent.click(priceTag);
    const rangeFields = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs = Array.from(
      rangeFields.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(inputs[0].value).toBe('10');
    expect(inputs[1].value).toBe('20');

    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('price')).toEqual({
      min: 10,
      max: 20,
    });
    // 最终值与表单当前值相同：不写回，也不触发 onChange
    expect(onChangeSpy).not.toHaveBeenCalled();
    expect(
      screen.getByTestId('compact-filter-tag-price').textContent,
    ).toContain('10 - 20');

    // 编辑期间外部 resetFields：同样通过 getValueProps 同步草稿回初始值
    fireEvent.click(screen.getByTestId('compact-filter-tag-price'));
    const rangeFields2 = await screen.findByTestId(
      'compact-filter-range-fields',
    );
    const inputs2 = Array.from(
      rangeFields2.querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.change(inputs2[0], { target: { value: '88' } });
    expect(inputs2[0].value).toBe('88');
    act(() => {
      formRef.current?.resetFields(['price']);
    });
    await waitFor(() => {
      expect(inputs2[0].value).toBe('10');
      expect(inputs2[1].value).toBe('20');
    });
  });

  it('🪕 covers multiple select-all toggle, array/object date formats, non-ISO weekRange parsing, and pending prefix dismiss paths', async () => {
    const onFinish = vi.fn();

    const { container } = render(
      <ConfigProvider locale={enUS}>
        <CompactFilter
          onFinish={onFinish}
          initialValues={{
            arrFmt: [dayjs('2026-03-01'), dayjs('2026-03-05')],
            objFmt: [dayjs('2026-06-01'), dayjs('2026-06-08')],
            enWeek: ['2026-10th', '2026-12th'],
          }}
        >
          <CompactFilter.select
            name="tags"
            label="标签"
            fieldProps={{ mode: 'multiple' }}
            options={[
              { label: '甲', value: 'a' },
              { label: '乙', value: 'b' },
              { label: '禁', value: 'c', disabled: true },
            ]}
          />
          <CompactFilter.input name="note" label="备注" />
          <CompactFilter.dateRange
            name="arrFmt"
            label="数组格式"
            fieldProps={{ format: ['YYYY/MM/DD', 'YYYY-MM-DD'] }}
          />
          <CompactFilter.dateRange
            name="objFmt"
            label="对象格式"
            fieldProps={{ format: { format: 'YYYY.MM.DD' } as never }}
          />
          <CompactFilter.weekRange name="enWeek" label="英文周" />
        </CompactFilter>
      </ConfigProvider>,
    );

    // 1. 数组格式与对象格式标签渲染
    expect(
      screen.getByTestId('compact-filter-tag-arrFmt').textContent,
    ).toContain('2026/03/01 - 2026/03/05');
    expect(
      screen.getByTestId('compact-filter-tag-objFmt').textContent,
    ).toContain('2026.06.01 - 2026.06.08');

    // 2. en_US 非 ISO 周字符串解析打开编辑面板
    fireEvent.click(screen.getByTestId('compact-filter-tag-enWeek'));
    const weekFields = await screen.findByTestId('compact-filter-range-fields');
    const weekInputs = Array.from(
      weekFields.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(weekInputs[0].value).toContain('2026');
    expect(weekInputs[1].value).toContain('2026');
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // 3. 多选全选 -> 取消单选 -> 取消全选
    const tailInput = container.querySelector<HTMLInputElement>(
      '.ant-pro-form-compact-filter-search input',
    )!;
    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-tags'));
    const selectAll = await screen.findByTestId('compact-filter-select-all');
    fireEvent.click(selectAll);
    const optA = screen.getByTestId('compact-filter-option-tags-a');
    fireEvent.click(optA);
    fireEvent.click(selectAll);
    fireEvent.click(selectAll);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(screen.queryByTestId('compact-filter-tag-tags')).toBeNull();

    // 4. 尾部前缀：点组件外部收起空前缀；全局 Esc 取消前缀草稿；空前缀点搜索退出并触发查询
    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-note'));
    expect(screen.getByTestId('compact-filter-pending-note')).toBeTruthy();
    fireEvent.mouseDown(document.body);
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-pending-note')).toBeNull();
    });

    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-note'));
    fireEvent.change(tailInput, { target: { value: 'esc-draft' } });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByTestId('compact-filter-pending-note')).toBeNull();
      expect(tailInput.value).toBe('');
    });

    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-note'));
    const searchBtn = container.querySelector<HTMLButtonElement>(
      '.ant-input-search-btn',
    )!;
    fireEvent.click(searchBtn);
    await waitFor(() => {
      expect(onFinish).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByTestId('compact-filter-pending-note')).toBeNull();
  });

  it('🪕 builtin range runs convertValue before getValueProps and reuses converted array across direct confirm and reopen', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const convertCsvSpy = vi.fn(
      (
        value: unknown,
        namePath: unknown,
        allValues?: Record<string, unknown>,
      ) => {
        const resolved = (namePath as (string | number)[]).reduce<unknown>(
          (acc, seg) =>
            acc && typeof acc === 'object'
              ? (acc as Record<string | number, unknown>)[seg]
              : undefined,
          allValues,
        );
        return String(resolved ?? value)
          .split(',')
          .map(Number);
      },
    );
    const convertObjSpy = vi.fn((value: unknown) => {
      const obj = value as { min: string; max: string };
      return [obj.min, obj.max];
    });
    const getValuePropsSpy = vi.fn((value: unknown) => ({
      value: (value as unknown[]).map(Number),
    }));

    const { container } = render(
      <CompactFilter
        formRef={formRef}
        initialValues={{
          csvPrice: '10,20',
          objPrice: { min: '30', max: '40' },
        }}
      >
        <CompactFilter.digitRange
          name="csvPrice"
          label="CSV价格"
          convertValue={convertCsvSpy}
        />
        <CompactFilter.digitRange
          name="objPrice"
          label="对象价格"
          convertValue={convertObjSpy}
          formItemProps={{
            getValueProps: getValuePropsSpy,
          }}
        />
      </CompactFilter>,
    );

    // 等隐藏区懒加载的 FormItem 完成首帧挂载并记录初始 convertValue 类型
    await waitFor(() => {
      expect(
        container.querySelectorAll(
          '[data-testid="compact-filter-hidden-fields"] .ant-form-item',
        ).length,
      ).toBe(2);
    });

    // 1. 仅配置 convertValue：初始标签正常格式化；打开预填；直接确认不丢条件；再次打开不重复对数组调 split
    expect(
      screen.getByTestId('compact-filter-tag-csvPrice').textContent,
    ).toContain('10 - 20');
    expect(convertCsvSpy).toHaveBeenCalledWith(
      '10,20',
      ['csvPrice'],
      expect.objectContaining({ csvPrice: '10,20' }),
    );

    fireEvent.click(screen.getByTestId('compact-filter-tag-csvPrice'));
    const csvFields = await screen.findByTestId('compact-filter-range-fields');
    const csvInputs = Array.from(
      csvFields.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(csvInputs[0].value).toBe('10');
    expect(csvInputs[1].value).toBe('20');

    // 不修改直接确认：保留条件 [10, 20]，不误清空
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('csvPrice')).toEqual([10, 20]);
    expect(
      screen.getByTestId('compact-filter-tag-csvPrice').textContent,
    ).toContain('10 - 20');

    // 确认后再次打开：store 已是数组，复用已转换值，不会再执行 value.split(',') 抛错
    convertCsvSpy.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-tag-csvPrice'));
    const csvFields2 = await screen.findByTestId('compact-filter-range-fields');
    const csvInputs2 = Array.from(
      csvFields2.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(csvInputs2[0].value).toBe('10');
    expect(csvInputs2[1].value).toBe('20');
    expect(convertCsvSpy).not.toHaveBeenCalled();

    // 编辑期间外部 resetFields 回到字符串初始值，重新执行 convertValue 同步草稿
    fireEvent.change(csvInputs2[0], { target: { value: '99' } });
    act(() => {
      formRef.current?.resetFields(['csvPrice']);
    });
    await waitFor(() => {
      expect(csvInputs2[0].value).toBe('10');
      expect(csvInputs2[1].value).toBe('20');
    });
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // 2. 同时配置 convertValue 与 getValueProps：渲染阶段不抛错，直接确认与再次打开均正常
    expect(
      screen.getByTestId('compact-filter-tag-objPrice').textContent,
    ).toContain('30 - 40');

    fireEvent.click(screen.getByTestId('compact-filter-tag-objPrice'));
    const objFields = await screen.findByTestId('compact-filter-range-fields');
    const objInputs = Array.from(
      objFields.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(objInputs[0].value).toBe('30');
    expect(objInputs[1].value).toBe('40');

    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('objPrice')).toEqual([30, 40]);
    expect(
      screen.getByTestId('compact-filter-tag-objPrice').textContent,
    ).toContain('30 - 40');

    convertObjSpy.mockClear();
    fireEvent.click(screen.getByTestId('compact-filter-tag-objPrice'));
    const objFields2 = await screen.findByTestId('compact-filter-range-fields');
    const objInputs2 = Array.from(
      objFields2.querySelectorAll<HTMLInputElement>('input'),
    );
    expect(objInputs2[0].value).toBe('30');
    expect(objInputs2[1].value).toBe('40');
    expect(convertObjSpy).not.toHaveBeenCalled();
  });

  it('🪕 builtin range presets reject endpoints excluded by disabledDate, disabledTime, or locked-side order', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const dateCalendarSpy = vi.fn();
    const lockedCalendarSpy = vi.fn();
    const timeCalendarSpy = vi.fn();
    const dtCalendarSpy = vi.fn();

    render(
      <CompactFilter
        formRef={formRef}
        defaultActiveFields={['dateSpan', 'lockedSpan', 'timeSpan', 'dtSpan']}
        initialValues={{
          lockedSpan: [dayjs('2026-04-10'), dayjs('2026-04-12')],
        }}
      >
        <CompactFilter.dateRange
          name="dateSpan"
          label="日期范围"
          fieldProps={{
            disabledDate: (current: dayjs.Dayjs) =>
              current.format('YYYY-MM-DD') === '2026-04-07',
            presets: [
              {
                label: '含禁用日',
                value: [dayjs('2026-04-01'), dayjs('2026-04-07')],
              },
              {
                label: '合法日期',
                value: [dayjs('2026-04-01'), dayjs('2026-04-05')],
              },
            ],
            onCalendarChange: dateCalendarSpy,
          }}
        />
        <CompactFilter.dateRange
          name="lockedSpan"
          label="锁起点"
          fieldProps={{
            disabled: [true, false],
            disabledDate: (
              current: dayjs.Dayjs,
              info?: { from?: dayjs.Dayjs },
            ) =>
              // 仅禁止超过 from 7 天的结束日；锁定起点自身 04-10 即使匹配也不应阻断
              current.format('YYYY-MM-DD') === '2026-04-10' ||
              Boolean(info?.from && current.diff(info.from, 'day') > 7),
            presets: [
              {
                label: '早于锁定起点',
                value: [dayjs('2026-04-01'), dayjs('2026-04-08')],
              },
              {
                label: '超7天结束日',
                value: [dayjs('2026-04-01'), dayjs('2026-04-20')],
              },
              {
                label: '合法结束日',
                value: [dayjs('2026-04-01'), dayjs('2026-04-15')],
              },
            ],
            onCalendarChange: lockedCalendarSpy,
          }}
        />
        <CompactFilter.timeRange
          name="timeSpan"
          label="时间范围"
          fieldProps={{
            disabledTime: () => ({
              disabledHours: () => [22],
              disabledMinutes: (hour: number) => (hour === 10 ? [30] : []),
              disabledSeconds: (hour: number, minute: number) =>
                hour === 11 && minute === 15 ? [45] : [],
            }),
            presets: [
              {
                label: '禁用小时',
                value: [
                  dayjs('2026-04-01 09:00:00'),
                  dayjs('2026-04-01 22:00:00'),
                ],
              },
              {
                label: '禁用分钟',
                value: [
                  dayjs('2026-04-01 10:30:00'),
                  dayjs('2026-04-01 12:00:00'),
                ],
              },
              {
                label: '禁用秒',
                value: [
                  dayjs('2026-04-01 09:00:00'),
                  dayjs('2026-04-01 11:15:45'),
                ],
              },
              {
                label: '合法时间',
                value: [
                  dayjs('2026-04-01 09:00:00'),
                  dayjs('2026-04-01 12:00:00'),
                ],
              },
            ],
            onCalendarChange: timeCalendarSpy,
          }}
        />
        <CompactFilter.dateTimeRange
          name="dtSpan"
          label="日期时间"
          fieldProps={{
            disabledTime: (_date: dayjs.Dayjs, partial: 'start' | 'end') =>
              partial === 'end' ? { disabledHours: () => [23] } : {},
            presets: [
              {
                label: '禁结束点',
                value: [
                  dayjs('2026-04-01 08:00:00'),
                  dayjs('2026-04-02 23:00:00'),
                ],
              },
              {
                label: '合法时间段',
                value: [
                  dayjs('2026-04-01 08:00:00'),
                  dayjs('2026-04-02 18:00:00'),
                ],
              },
            ],
            onCalendarChange: dtCalendarSpy,
          }}
        />
      </CompactFilter>,
    );

    // 1. dateRange：含 disabledDate 的预设不更新草稿；合法预设可更新并确认
    fireEvent.click(screen.getByTestId('compact-filter-tag-dateSpan'));
    await screen.findByTestId('compact-filter-range-presets');
    const dateInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '含禁用日' }));
    expect(dateInputs[0].value).toBe('');
    expect(dateInputs[1].value).toBe('');
    expect(dateCalendarSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '合法日期' }));
    expect(dateInputs[0].value).toBe('2026-04-01');
    expect(dateInputs[1].value).toBe('2026-04-05');
    expect(dateCalendarSpy).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-dateSpan').textContent,
    ).toContain('2026-04-01 - 2026-04-05');

    // 2. disabled=[true, false]：跳过锁定起点校验，校验结束端时传入锁定起点作为 from，并拒绝早于锁定起点的预设
    fireEvent.click(screen.getByTestId('compact-filter-tag-lockedSpan'));
    await screen.findByTestId('compact-filter-range-presets');
    const lockedInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '早于锁定起点' }));
    expect(lockedInputs[1].value).toBe('2026-04-12');
    fireEvent.click(screen.getByRole('button', { name: '超7天结束日' }));
    expect(lockedInputs[1].value).toBe('2026-04-12');
    expect(lockedCalendarSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '合法结束日' }));
    expect(lockedInputs[0].value).toBe('2026-04-10');
    expect(lockedInputs[1].value).toBe('2026-04-15');
    expect(lockedCalendarSpy).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    // 3. timeRange：校验禁用小时/分钟/秒
    fireEvent.click(screen.getByTestId('compact-filter-tag-timeSpan'));
    await screen.findByTestId('compact-filter-range-presets');
    const timeInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '禁用小时' }));
    fireEvent.click(screen.getByRole('button', { name: '禁用分钟' }));
    fireEvent.click(screen.getByRole('button', { name: '禁用秒' }));
    expect(timeInputs[0].value).toBe('');
    expect(timeInputs[1].value).toBe('');
    expect(timeCalendarSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '合法时间' }));
    expect(timeInputs[0].value).toBe('09:00:00');
    expect(timeInputs[1].value).toBe('12:00:00');
    expect(timeCalendarSpy).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');

    // 4. dateTimeRange：校验 showTime 禁用时间
    fireEvent.click(screen.getByTestId('compact-filter-tag-dtSpan'));
    await screen.findByTestId('compact-filter-range-presets');
    const dtInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '禁结束点' }));
    expect(dtInputs[0].value).toBe('');
    expect(dtCalendarSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '合法时间段' }));
    expect(dtInputs[0].value).toBe('2026-04-01 08:00:00');
    expect(dtInputs[1].value).toBe('2026-04-02 18:00:00');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-dtSpan').textContent,
    ).toContain('2026-04-01 08:00:00 - 2026-04-02 18:00:00');
  });

  it('🪕 evicts convertValue type cache on field removal and validates locked-endpoint time precision on presets', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const convertCsv = vi.fn((value: unknown) =>
      String(value).split(',').map(Number),
    );
    const convertObjArr = vi.fn((value: unknown) =>
      (value as { amount: number }[]).map((item) => item.amount),
    );

    const renderDynamic = (mode: 'csv' | 'none' | 'objArr') => (
      <CompactFilter
        formRef={formRef}
        initialValues={{
          price: '10,20',
        }}
      >
        {mode === 'csv' ? (
          <CompactFilter.digitRange
            name="price"
            label="价格"
            convertValue={convertCsv}
          />
        ) : null}
        {mode === 'objArr' ? (
          <CompactFilter.digitRange
            name="price"
            label="价格"
            convertValue={convertObjArr}
          />
        ) : null}
      </CompactFilter>
    );

    // 1. 同名字段 price 先以 string->array 挂载，移除后再以 object[]->number[] 挂载，新转换器不得被旧缓存跳过
    const { rerender, unmount } = render(renderDynamic('csv'));
    expect(
      screen.getByTestId('compact-filter-tag-price').textContent,
    ).toContain('10 - 20');

    rerender(renderDynamic('none'));
    act(() => {
      formRef.current?.setFieldsValue({
        price: [{ amount: 30 }, { amount: 40 }],
      });
    });
    rerender(renderDynamic('objArr'));

    await waitFor(() => {
      expect(
        screen.getByTestId('compact-filter-tag-price').textContent,
      ).toContain('30 - 40');
    });
    fireEvent.click(screen.getByTestId('compact-filter-tag-price'));
    const remountInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll<HTMLInputElement>('input'),
    );
    expect(remountInputs[0].value).toBe('30');
    expect(remountInputs[1].value).toBe('40');
    expect(convertObjArr).toHaveBeenCalled();
    unmount();

    // 2. 锁定端点的时间精度顺序校验（timeRange、同日 dateTimeRange、以及 order=false 放行）
    const lockedTimeCal = vi.fn();
    const unorderedTimeCal = vi.fn();
    const lockedDtCal = vi.fn();
    render(
      <CompactFilter
        defaultActiveFields={['lockedTime', 'unorderedTime', 'lockedDt']}
        initialValues={{
          lockedTime: [
            dayjs('2026-04-10 10:00:00'),
            dayjs('2026-04-10 12:00:00'),
          ],
          unorderedTime: [
            dayjs('2026-04-10 10:00:00'),
            dayjs('2026-04-10 12:00:00'),
          ],
          lockedDt: [
            dayjs('2026-04-10 10:00:00'),
            dayjs('2026-04-10 12:00:00'),
          ],
        }}
      >
        <CompactFilter.timeRange
          name="lockedTime"
          label="锁起时间"
          fieldProps={{
            disabled: [true, false],
            presets: [
              {
                label: '逆序时间',
                value: [
                  dayjs('2026-04-10 08:00:00'),
                  dayjs('2026-04-10 09:00:00'),
                ],
              },
              {
                label: '合法结束时间',
                value: [
                  dayjs('2026-04-10 08:00:00'),
                  dayjs('2026-04-10 11:00:00'),
                ],
              },
            ],
            onCalendarChange: lockedTimeCal,
          }}
        />
        <CompactFilter.timeRange
          name="unorderedTime"
          label="不限顺序时间"
          fieldProps={{
            disabled: [true, false],
            order: false,
            presets: [
              {
                label: '允许早于起点',
                value: [
                  dayjs('2026-04-10 08:00:00'),
                  dayjs('2026-04-10 09:00:00'),
                ],
              },
            ],
            onCalendarChange: unorderedTimeCal,
          }}
        />
        <CompactFilter.dateTimeRange
          name="lockedDt"
          label="锁起日期时间"
          fieldProps={{
            disabled: [true, false],
            presets: [
              {
                label: '同日逆序',
                value: [
                  dayjs('2026-04-10 08:00:00'),
                  dayjs('2026-04-10 09:00:00'),
                ],
              },
              {
                label: '同日合法',
                value: [
                  dayjs('2026-04-10 08:00:00'),
                  dayjs('2026-04-10 11:00:00'),
                ],
              },
            ],
            onCalendarChange: lockedDtCal,
          }}
        />
      </CompactFilter>,
    );

    // timeRange：拒绝 09:00，接受 11:00
    fireEvent.click(screen.getByTestId('compact-filter-tag-lockedTime'));
    await screen.findByTestId('compact-filter-range-presets');
    const tInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '逆序时间' }));
    expect(tInputs[1].value).toBe('12:00:00');
    expect(lockedTimeCal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '合法结束时间' }));
    expect(tInputs[0].value).toBe('10:00:00');
    expect(tInputs[1].value).toBe('11:00:00');
    expect(lockedTimeCal).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // timeRange + order:false：允许 09:00
    fireEvent.click(screen.getByTestId('compact-filter-tag-unorderedTime'));
    await screen.findByTestId('compact-filter-range-presets');
    const uInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '允许早于起点' }));
    expect(uInputs[0].value).toBe('10:00:00');
    expect(uInputs[1].value).toBe('09:00:00');
    expect(unorderedTimeCal).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');

    // dateTimeRange 同日：拒绝 09:00，接受 11:00
    fireEvent.click(screen.getByTestId('compact-filter-tag-lockedDt'));
    await screen.findByTestId('compact-filter-range-presets');
    const dtInputs = Array.from(
      screen
        .getByTestId('compact-filter-range-fields')
        .querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.click(screen.getByRole('button', { name: '同日逆序' }));
    expect(dtInputs[1].value).toBe('2026-04-10 12:00:00');
    expect(lockedDtCal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '同日合法' }));
    expect(dtInputs[0].value).toBe('2026-04-10 10:00:00');
    expect(dtInputs[1].value).toBe('2026-04-10 11:00:00');
    expect(lockedDtCal).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');
  });

  it('🪕 blocks confirming manually reversed locked ranges with inline error and cancels active edit session when field is removed', async () => {
    // 1. 锁定一端时手动修改为逆序：显示面板内错误提示、阻止确认落库；order:false 仍放行
    const timeFormRef = React.createRef<ProFormInstance>();
    const lockedTimeOnChange = vi.fn();
    const lockedTimeOnOk = vi.fn();
    const { unmount } = render(
      <CompactFilter
        formRef={timeFormRef}
        defaultActiveFields={['lockedTime', 'unorderedTime', 'lockedDt']}
        initialValues={{
          lockedTime: [
            dayjs('2026-04-10 10:00:00'),
            dayjs('2026-04-10 12:00:00'),
          ],
          unorderedTime: [
            dayjs('2026-04-10 10:00:00'),
            dayjs('2026-04-10 12:00:00'),
          ],
          lockedDt: [
            dayjs('2026-04-10 10:00:00'),
            dayjs('2026-04-10 12:00:00'),
          ],
        }}
      >
        <CompactFilter.timeRange
          name="lockedTime"
          label="锁起时间"
          fieldProps={{
            disabled: [true, false],
            onChange: lockedTimeOnChange,
            onOk: lockedTimeOnOk,
          }}
        />
        <CompactFilter.timeRange
          name="unorderedTime"
          label="不限顺序"
          fieldProps={{
            disabled: [true, false],
            order: false,
          }}
        />
        <CompactFilter.dateTimeRange
          name="lockedDt"
          label="锁起日期时间"
          fieldProps={{
            disabled: [true, false],
          }}
        />
      </CompactFilter>,
    );

    const pickTimeHour = async (input: HTMLInputElement, hourText: string) => {
      fireEvent.mouseDown(input);
      fireEvent.click(input);
      const dropdown = await waitFor(() => {
        const list = Array.from(
          document.querySelectorAll<HTMLElement>(
            '.ant-picker-dropdown:not(.ant-picker-dropdown-hidden)',
          ),
        );
        const last = list.at(-1);
        expect(last).toBeTruthy();
        return last!;
      });
      const hourCell = Array.from(
        dropdown.querySelectorAll<HTMLElement>(
          '.ant-picker-time-panel-column:first-child .ant-picker-time-panel-cell-inner',
        ),
      ).find((el) => el.textContent === hourText);
      expect(hourCell).toBeTruthy();
      fireEvent.click(hourCell!);
      const okBtn = dropdown.querySelector<HTMLButtonElement>(
        '.ant-picker-ok button',
      );
      expect(okBtn).toBeTruthy();
      fireEvent.click(okBtn!);
    };

    // timeRange：将结束端手动改为 09:00 -> 显示错误提示，点确定保留面板且不写入逆序值
    fireEvent.click(screen.getByTestId('compact-filter-tag-lockedTime'));
    const timeInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll<HTMLInputElement>('input'),
    );
    await pickTimeHour(timeInputs[1], '09');
    expect(screen.getByTestId('compact-filter-range-error')).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    expect(lockedTimeOnChange).not.toHaveBeenCalled();
    expect(lockedTimeOnOk).not.toHaveBeenCalled();
    const unchangedTime = timeFormRef.current?.getFieldValue('lockedTime') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(unchangedTime[0].format('HH:mm:ss')).toBe('10:00:00');
    expect(unchangedTime[1].format('HH:mm:ss')).toBe('12:00:00');

    // 修正为 11:00 -> 错误消失，确认成功保存
    await pickTimeHour(timeInputs[1], '11');
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const updatedTime = timeFormRef.current?.getFieldValue('lockedTime') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(updatedTime[0].format('HH:mm:ss')).toBe('10:00:00');
    expect(updatedTime[1].format('HH:mm:ss')).toBe('11:00:00');
    expect(lockedTimeOnChange).toHaveBeenCalledTimes(1);
    expect(lockedTimeOnOk).toHaveBeenCalledTimes(1);

    // order:false：手动改结束端为 09:00 仍可正常确认
    fireEvent.click(screen.getByTestId('compact-filter-tag-unorderedTime'));
    const unorderedInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll<HTMLInputElement>('input'),
    );
    await pickTimeHour(unorderedInputs[1], '09');
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const unorderedSaved = timeFormRef.current?.getFieldValue(
      'unorderedTime',
    ) as [dayjs.Dayjs, dayjs.Dayjs];
    expect(unorderedSaved[0].format('HH:mm:ss')).toBe('10:00:00');
    expect(unorderedSaved[1].format('HH:mm:ss')).toBe('09:00:00');

    // dateTimeRange：锁起点 2026-04-10 10:00，同日手动改终点为 09:00 -> 显示提示并阻止确认；改为 11:00 后确认成功
    fireEvent.click(screen.getByTestId('compact-filter-tag-lockedDt'));
    const dtInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll<HTMLInputElement>('input'),
    );
    await pickTimeHour(dtInputs[1], '09');
    expect(screen.getByTestId('compact-filter-range-error')).toBeTruthy();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    expect(screen.getByTestId('compact-filter-panel')).toBeTruthy();
    const unchangedDt = timeFormRef.current?.getFieldValue('lockedDt') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(unchangedDt[1].format('YYYY-MM-DD HH:mm:ss')).toBe(
      '2026-04-10 12:00:00',
    );

    await pickTimeHour(dtInputs[1], '11');
    expect(screen.queryByTestId('compact-filter-range-error')).toBeNull();
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    const updatedDt = timeFormRef.current?.getFieldValue('lockedDt') as [
      dayjs.Dayjs,
      dayjs.Dayjs,
    ];
    expect(updatedDt[0].format('YYYY-MM-DD HH:mm:ss')).toBe(
      '2026-04-10 10:00:00',
    );
    expect(updatedDt[1].format('YYYY-MM-DD HH:mm:ss')).toBe(
      '2026-04-10 11:00:00',
    );
    unmount();

    // 2. 编辑中移除字段（无 convertValue）-> 立即取消编辑会话与草稿，重挂同名字段不恢复旧草稿覆盖新值
    const remountFormRef = React.createRef<ProFormInstance>();
    const renderEditable = (includePrice: boolean) => (
      <CompactFilter
        formRef={remountFormRef}
        initialValues={{ price: [10, 20] }}
      >
        {includePrice ? (
          <CompactFilter.digitRange name="price" label="价格" />
        ) : null}
        <CompactFilter.input name="other" label="其他" />
      </CompactFilter>
    );

    const { rerender } = render(renderEditable(true));
    fireEvent.click(screen.getByTestId('compact-filter-tag-price'));
    const editInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll<HTMLInputElement>('input'),
    );
    fireEvent.change(editInputs[0], { target: { value: '15' } });
    expect(editInputs[0].value).toBe('15');

    // 移除正在编辑的字段 -> 编辑面板应自动关闭
    rerender(renderEditable(false));
    await expectPanelClosed('compact-filter-panel');

    // 外部写入新值 [30, 40] 并重挂同名字段 -> 面板保持关闭，重新打开看到 [30, 40] 而非旧草稿 [15, 20]
    act(() => {
      remountFormRef.current?.setFieldsValue({ price: [30, 40] });
    });
    rerender(renderEditable(true));
    await expectPanelClosed('compact-filter-panel');
    expect(
      screen.getByTestId('compact-filter-tag-price').textContent,
    ).toContain('30 - 40');

    fireEvent.click(screen.getByTestId('compact-filter-tag-price'));
    const reopenedInputs = Array.from(
      (
        await screen.findByTestId('compact-filter-range-fields')
      ).querySelectorAll<HTMLInputElement>('input'),
    );
    expect(reopenedInputs[0].value).toBe('30');
    expect(reopenedInputs[1].value).toBe('40');
    fireEvent.click(screen.getByTestId('compact-filter-confirm'));
    await expectPanelClosed('compact-filter-panel');
    expect(remountFormRef.current?.getFieldValue('price')).toEqual([30, 40]);
  });

  it('🪕 rolls back uncommitted generic editor draft when the edited field is dynamically removed', async () => {
    const formRef = React.createRef<ProFormInstance>();
    const onValuesChange = vi.fn();

    const renderGeneric = (includeAmount: boolean, includeExtra = true) => (
      <CompactFilter
        formRef={formRef}
        initialValues={{ amount: 5 }}
        onValuesChange={onValuesChange}
      >
        {includeAmount ? (
          <CompactFilter.digit name="amount" label="数量" />
        ) : null}
        {includeExtra ? (
          <CompactFilter.digit name="extra" label="新增数" />
        ) : null}
        <CompactFilter.input name="other" label="其他" />
      </CompactFilter>
    );

    // 1. 已有通用字段打开改为 77 但未确认，动态移除后立即回滚为 5 并通知纠正；重挂后打开取消仍为 5
    const { rerender } = render(renderGeneric(true));
    fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
    const digitInput = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector<HTMLInputElement>('input')!;
    fireEvent.change(digitInput, { target: { value: '77' } });
    await waitFor(() => {
      expect(formRef.current?.getFieldValue('amount')).toBe(77);
    });

    onValuesChange.mockClear();
    rerender(renderGeneric(false));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('amount')).toBe(5);
    expect(onValuesChange).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 5 }),
      expect.objectContaining({ amount: 5 }),
    );

    rerender(renderGeneric(true));
    expect(
      screen.getByTestId('compact-filter-tag-amount').textContent,
    ).toContain('5');
    fireEvent.click(screen.getByTestId('compact-filter-tag-amount'));
    const reopenedInput = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector<HTMLInputElement>('input')!;
    expect(reopenedInput.value).toBe('5');
    fireEvent.click(screen.getByTestId('compact-filter-cancel'));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('amount')).toBe(5);

    // 2. 新添加但未确认的通用字段在编辑期间被移除：回滚为 undefined 并移除临时空标签
    const tailInput = document.querySelector<HTMLInputElement>(
      '.ant-pro-form-compact-filter-search input',
    )!;
    fireEvent.click(tailInput);
    fireEvent.click(await screen.findByTestId('compact-filter-add-extra'));
    const extraInput = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector<HTMLInputElement>('input')!;
    fireEvent.change(extraInput, { target: { value: '88' } });
    await waitFor(() => {
      expect(formRef.current?.getFieldValue('extra')).toBe(88);
    });
    rerender(renderGeneric(true, false));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('extra')).toBeUndefined();
    rerender(renderGeneric(true, true));
    expect(screen.queryByTestId('compact-filter-tag-extra')).toBeNull();
  });

  it('🪕 skips snapshot writeback on removed generic fields when merged preserve is false', async () => {
    // 1. 表单级 preserve=false：编辑中移除字段后不把快照旧值写回 store
    const formRef = React.createRef<ProFormInstance>();
    const onValuesChange = vi.fn();
    const renderNonPreserved = (includeAmount: boolean) => (
      <CompactFilter
        formRef={formRef}
        preserve={false}
        onValuesChange={onValuesChange}
      >
        {includeAmount ? (
          <CompactFilter.digit name="amount" label="数量" />
        ) : null}
        <CompactFilter.input name="other" label="其他" />
      </CompactFilter>
    );

    const { rerender, unmount } = render(renderNonPreserved(true));
    act(() => {
      formRef.current?.setFieldsValue({ amount: 5 });
    });
    const tag = await screen.findByTestId('compact-filter-tag-amount');
    fireEvent.click(tag);
    const input = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector<HTMLInputElement>('input')!;
    fireEvent.change(input, { target: { value: '77' } });
    await waitFor(() => {
      expect(formRef.current?.getFieldValue('amount')).toBe(77);
    });

    onValuesChange.mockClear();
    rerender(renderNonPreserved(false));
    await expectPanelClosed('compact-filter-panel');
    expect(formRef.current?.getFieldValue('amount')).toBeUndefined();
    expect(onValuesChange).not.toHaveBeenCalled();

    // 重新挂载后不应复活旧值 5
    rerender(renderNonPreserved(true));
    expect(formRef.current?.getFieldValue('amount')).toBeUndefined();
    unmount();

    // 2. 字段级 formItemProps.preserve=false（表单默认 preserve=true）：同样不回写快照
    const fieldFormRef = React.createRef<ProFormInstance>();
    const renderFieldNonPreserved = (includeAmount: boolean) => (
      <CompactFilter formRef={fieldFormRef}>
        {includeAmount ? (
          <CompactFilter.digit
            name="amount"
            label="数量"
            formItemProps={{ preserve: false }}
          />
        ) : null}
        <CompactFilter.input name="other" label="其他" />
      </CompactFilter>
    );

    const { rerender: rerenderField } = render(renderFieldNonPreserved(true));
    act(() => {
      fieldFormRef.current?.setFieldsValue({ amount: 5 });
    });
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const fieldInput = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector<HTMLInputElement>('input')!;
    fireEvent.change(fieldInput, { target: { value: '88' } });
    await waitFor(() => {
      expect(fieldFormRef.current?.getFieldValue('amount')).toBe(88);
    });
    rerenderField(renderFieldNonPreserved(false));
    await expectPanelClosed('compact-filter-panel');
    expect(fieldFormRef.current?.getFieldValue('amount')).toBeUndefined();

    // 3. 面板打开期间将字段从 preserve=false 动态切为 preserve=true 再移除：应按最新 preserve=true 回滚为 5
    const toggleFormRef = React.createRef<ProFormInstance>();
    const renderTogglePreserve = (
      includeAmount: boolean,
      fieldPreserve: boolean,
    ) => (
      <CompactFilter formRef={toggleFormRef}>
        {includeAmount ? (
          <CompactFilter.digit
            name="amount"
            label="数量"
            formItemProps={{ preserve: fieldPreserve }}
          />
        ) : null}
        <CompactFilter.input name="other" label="其他" />
      </CompactFilter>
    );

    const { rerender: rerenderToggle } = render(
      renderTogglePreserve(true, false),
    );
    act(() => {
      toggleFormRef.current?.setFieldsValue({ amount: 5 });
    });
    fireEvent.click(await screen.findByTestId('compact-filter-tag-amount'));
    const toggleInput = (
      await screen.findByTestId('compact-filter-panel')
    ).querySelector<HTMLInputElement>('input')!;
    fireEvent.change(toggleInput, { target: { value: '77' } });
    await waitFor(() => {
      expect(toggleFormRef.current?.getFieldValue('amount')).toBe(77);
    });
    rerenderToggle(renderTogglePreserve(true, true));
    rerenderToggle(renderTogglePreserve(false, true));
    await expectPanelClosed('compact-filter-panel');
    expect(toggleFormRef.current?.getFieldValue('amount')).toBe(5);
  });
});
