import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { EditableProTable, type ProColumns } from '../../src';

/**
 * #8859:EditableProTable 违反 rules 时行高被 ant-form-item-margin-offset 撑高。
 * 现机制:InlineErrorFormItem 给 form-item 应用 -5px 内联 margin(margin-block),
 * antd ItemHolder 测得后渲染 margin-offset 补偿层(margin-bottom: +5px),
 * 两者等量反向、净占位为 0,校验错误出现/消失时行高稳定。
 * 断言目标:额外占位必须被完全抵消,而非禁止渲染 offset 节点。
 * 注意:「净占位为 0」只指 offset 与 form-item 自身的 margin 等量反向。相对没有
 * help 占位的普通列,offset 仍是多出来的 5px,由下方用例覆盖的隐藏规则处理。
 */

type Task = { id: number; title: string; status: 'open' | 'closed' };

/**
 * 带 rules 的列走气泡校验分支，靠 help="" 让 explain 容器常驻。antd 因此把该项
 * 视为「有提示」，追加 margin-offset 去抵消 form-item 自身的 margin-bottom:
 * 普通列占位 -5 + 32 - 5 = 22，带 rules 的列下边距被抵消成 0，占位 -5 + 32 + 0 = 27，
 * 单元格高出 5px。td 是 vertical-align: middle，同一行里带 rules 的控件就比不带的高 2.5px。
 * happy-dom 没有布局，这里锁定的是「offset 节点落在隐藏规则的类名下」+「规则已注册」。
 */
describe('editable popover cell alignment', () => {
  it('keeps ruled cells on the same baseline as cells without rules', async () => {
    const columns: ProColumns<Task>[] = [
      {
        title: '任务名称',
        dataIndex: 'title',
        formItemProps: {
          rules: [{ required: true, message: '请输入任务名称' }],
        },
      },
      {
        title: '状态',
        dataIndex: 'status',
        valueType: 'select',
        valueEnum: { open: '待处理', closed: '已完成' },
      },
    ];
    const { container } = render(
      <EditableProTable<Task>
        rowKey="id"
        recordCreatorProps={false}
        columns={columns}
        value={[{ id: 1, title: '修复登录超时问题', status: 'closed' }]}
        editable={{ editableKeys: [1] }}
      />,
    );

    await waitFor(() => {
      expect(container.querySelectorAll('.ant-form-item').length).toBeGreaterThan(
        1,
      );
    });

    const [ruledItem, plainItem] = Array.from(
      container.querySelectorAll<HTMLElement>('.ant-form-item'),
    );

    // 只有气泡校验分支挂这个类名，普通列的 form-item 不受影响
    expect(
      ruledItem?.classList.contains('ant-pro-form-item-error-popover'),
    ).toBe(true);
    expect(
      plainItem?.classList.contains('ant-pro-form-item-error-popover'),
    ).toBe(false);

    // help="" 常驻，antd 会一直渲染 offset 节点，它必须落在被隐藏的类名下
    expect(
      ruledItem?.querySelector(':scope > .ant-form-item-margin-offset'),
    ).toBeTruthy();

    const css = Array.from(document.querySelectorAll('style[data-css-hash]'))
      .map((style) => style.textContent ?? '')
      .join('\n');
    expect(css).toMatch(
      /\.ant-pro-form-item-error-popover\s+\.ant-form-item-margin-offset\s*\{[^}]*display:\s*none/,
    );
  });
});

describe('#8859 editable rules margin', () => {
  it('editing cell error keeps net-zero extra space', async () => {
    const { container } = render(
      <EditableProTable
        rowKey="id"
        recordCreatorProps={false}
        editable={{ editableKeys: [1] }}
        value={[{ id: 1, name: '' }]}
        columns={[
          {
            title: '名称',
            dataIndex: 'name',
            formItemProps: {
              rules: [{ required: true, message: '必填名称' }],
            },
          },
          {
            title: '操作',
            valueType: 'option',
          },
        ]}
      />,
    );

    // 进入编辑态后输入框存在
    const input = await waitFor(() => {
      const el = Array.from(container.querySelectorAll('input')).find(
        (i) => i.style.display !== 'none',
      );
      expect(el).toBeTruthy();
      return el!;
    });

    // 触发校验:修改后清空
    fireEvent.change(input, { target: { value: 'a' } });
    fireEvent.change(input, { target: { value: '' } });

    // 校验错误状态生效
    await waitFor(() => {
      const errorItem = container.querySelector('.ant-form-item-has-error');
      expect(errorItem).toBeTruthy();
    });

    // 核心断言:额外占位被完全抵消。
    // form-item 自带 -5px 内联 margin(margin-block),antd ItemHolder 用
    // getComputedStyle 测量后渲染 margin-offset 补偿层。jsdom 无布局引擎,
    // 测得样式表默认 24px → offset=-24px;真实浏览器测得 -5px → offset=+5px。
    // 不变量:offset 必须与测得的 form-item margin 等量反向,两者之和为 0。
    const offsetEl = container.querySelector<HTMLElement>(
      '.ant-form-item-margin-offset',
    );
    expect(offsetEl, 'margin-offset compensation layer exists').toBeTruthy();

    const formItem = container.querySelector<HTMLElement>('.ant-form-item');
    const style = formItem?.getAttribute('style') || '';
    expect(style).toContain('margin-block-start: -5px');

    // jsdom 环境测量值为样式表默认(24px),offset 取负后恰好抵消
    const offsetMargin = Number.parseFloat(offsetEl?.style.marginBottom || '');
    const measuredMargin = Number.parseFloat(
      getComputedStyle(formItem as HTMLElement).marginBottom,
    );
    expect(
      offsetMargin + measuredMargin,
      'offset compensates the measured form-item margin',
    ).toBe(0);
  });
});
