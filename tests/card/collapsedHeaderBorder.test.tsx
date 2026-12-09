import { ProCard } from '@ant-design/pro-components';
import { fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  document.body.innerHTML = '';
});

const tabs = {
  items: [
    {
      key: 'a',
      label: 'TabA',
      children: <div data-testid="tab-content">A</div>,
    },
  ],
};

const getHead = (container: HTMLElement) =>
  container.querySelector('.ant-card-head') as HTMLElement;

const getBody = (container: HTMLElement) =>
  container.querySelector('.ant-card-body') as HTMLElement;

/**
 * body / shell 是否可见由 `Card/style.ts` 的规则决定（非内联），
 * 去掉底边依赖「收起后它们确实被隐藏」，所以这里断言计算样式。
 */
const computedDisplay = (el: HTMLElement) => getComputedStyle(el).display;

/**
 * antd 路径的 header 底边由 antd 的 `.ant-card-head` 规则提供，
 * ProCard 只能靠内联样式覆盖，所以这里断言内联值。
 * 浏览器可能把 `border-bottom` shorthand 展开成 longhand，两种写法都认。
 */
const inlineBorderStyle = (el: HTMLElement) =>
  el.style.getPropertyValue('border-bottom-style') ||
  el.style.getPropertyValue('border-bottom');

const inlineMarginBottom = (el: HTMLElement) =>
  el.style.getPropertyValue('margin-bottom');

describe('ProCard collapsed header border', () => {
  it('headerBordered: 收起后去掉 header 底边，展开后恢复 antd 皮肤', () => {
    const { container, getByText } = render(
      <ProCard title="卡片标题" headerBordered collapsible>
        <div data-testid="content">内容</div>
      </ProCard>,
    );
    // 展开：不覆盖 antd 的底边
    expect(inlineBorderStyle(getHead(container))).toBe('');
    expect(inlineMarginBottom(getHead(container))).toBe('');

    fireEvent.click(getByText('卡片标题'));
    // 收起：底边去掉；antd head 的 -1px margin 是为压住卡片下边框，一并归零
    expect(inlineBorderStyle(getHead(container))).toBe('none');
    expect(inlineMarginBottom(getHead(container))).toBe('0px');

    fireEvent.click(getByText('卡片标题'));
    expect(inlineBorderStyle(getHead(container))).toBe('');
    expect(inlineMarginBottom(getHead(container))).toBe('');
  });

  it('type="inner": collapsed 时去掉 header 底边', () => {
    const { container } = render(
      <ProCard title="卡片标题" type="inner" collapsed>
        <div data-testid="content">内容</div>
      </ProCard>,
    );
    expect(inlineBorderStyle(getHead(container))).toBe('none');
    expect(inlineMarginBottom(getHead(container))).toBe('0px');
  });

  it('无 collapsible 的 collapsed + tabs: tabs 仍在 header 下方，保留底边', () => {
    const { container, getByTestId } = render(
      <ProCard title="卡片标题" headerBordered collapsed tabs={tabs}>
        <div data-testid="content">内容</div>
      </ProCard>,
    );
    expect(getByTestId('tab-content')).toBeTruthy();
    expect(computedDisplay(getBody(container))).not.toBe('none');
    expect(inlineBorderStyle(getHead(container))).toBe('');
    expect(inlineMarginBottom(getHead(container))).toBe('');
  });

  it('collapsible + tabs 收起: body 被 CSS 隐藏，去掉底边', () => {
    const { container } = render(
      <ProCard
        title="卡片标题"
        headerBordered
        collapsible
        tabs={tabs}
        defaultCollapsed
      >
        <div data-testid="content">内容</div>
      </ProCard>,
    );
    // 前提：body（含 tabs）被 Card/style.ts 的规则隐藏
    expect(computedDisplay(getBody(container))).toBe('none');
    expect(inlineBorderStyle(getHead(container))).toBe('none');
    expect(inlineMarginBottom(getHead(container))).toBe('0px');
  });

  it.each([
    ['split', { split: 'horizontal' as const }],
    ['嵌套子卡片', {}],
  ])(
    '布局壳（%s）+ collapsed（无 collapsible）+ tabs: tabs 随 shell 隐藏，去掉底边',
    (_name, shellProps) => {
      const { container } = render(
        <ProCard
          title="卡片标题"
          headerBordered
          collapsed
          tabs={tabs}
          {...shellProps}
        >
          <ProCard>子卡片</ProCard>
        </ProCard>,
      );
      // 布局壳收起时 tabs 一起藏进 shell，header 下方已无内容
      const shell = container.querySelector<HTMLElement>(
        '.ant-pro-card-collapse-shell',
      )!;
      expect(computedDisplay(shell)).toBe('none');
      expect(inlineBorderStyle(getHead(container))).toBe('none');
      expect(inlineMarginBottom(getHead(container))).toBe('0px');
    },
  );

  it('未开 headerBordered: 收起只去掉底边，不动 margin', () => {
    const { container } = render(
      <ProCard title="卡片标题" collapsible defaultCollapsed>
        <div data-testid="content">内容</div>
      </ProCard>,
    );
    expect(inlineBorderStyle(getHead(container))).toBe('none');
    expect(inlineMarginBottom(getHead(container))).toBe('');
  });
});
