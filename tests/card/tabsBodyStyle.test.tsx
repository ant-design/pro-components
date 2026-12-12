import { ProCard } from '@ant-design/pro-components';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
});

const items = [
  { key: 'a', label: 'A', children: <div data-testid="tab-content">内容</div> },
];
const bodyStyle = { background: 'rgb(1, 2, 3)', padding: 24 };

const getTabs = (container: HTMLElement) => {
  const node = container.querySelector<HTMLElement>('.ant-pro-card-tabs');
  expect(node).toBeTruthy();
  return node!;
};

describe('ProCard tabs 与 styles.body', () => {
  it('legacy 路径（ghost）：styles.body 落在标签节点上，padding 固定为 0', () => {
    const { container } = render(
      <ProCard ghost tabs={{ items }} styles={{ body: bodyStyle }} />,
    );

    expect(container.querySelector('.ant-pro-card')).toHaveClass(
      'ant-pro-card-legacy',
    );
    expect(getTabs(container)).toHaveStyle({
      background: 'rgb(1, 2, 3)',
      padding: '0px',
    });
  });

  it('legacy 路径：tabs.cardProps.ghost 时标签节点不带 padding', () => {
    const { container } = render(
      <ProCard
        ghost
        tabs={{ cardProps: { ghost: true }, items }}
        styles={{ body: bodyStyle }}
      />,
    );

    expect(getTabs(container)).toHaveClass('ant-pro-card-tabs-ghost');
    expect(getTabs(container)).toHaveStyle({ padding: '0px' });
  });

  it('antd 路径：styles.body 只落在 body 上，不再重复落到标签节点', () => {
    const { container } = render(
      <ProCard
        tabs={{ items }}
        styles={{ body: { background: 'rgba(0, 0, 0, 0.5)' } }}
      />,
    );

    expect(container.querySelector('.ant-card-body')).toHaveStyle({
      background: 'rgba(0, 0, 0, 0.5)',
      padding: '0px',
    });
    expect(getTabs(container).style.background).toBe('');
  });

  it('tabs.style 优先于 styles.body', () => {
    const { container } = render(
      <ProCard
        ghost
        tabs={{ items, style: { background: 'rgb(4, 5, 6)' } }}
        styles={{ body: bodyStyle }}
      />,
    );

    expect(getTabs(container)).toHaveStyle({ background: 'rgb(4, 5, 6)' });
  });
});

describe('ProCard tabs 与 classNames.body', () => {
  it('legacy 路径（ghost）：自定义 body 类名落在标签节点上', () => {
    const { container } = render(
      <ProCard ghost tabs={{ items }} classNames={{ body: 'my-body' }} />,
    );

    expect(getTabs(container)).toHaveClass('my-body');
  });

  it('antd 路径：只落在 body 上，不再重复落到标签节点', () => {
    const { container } = render(
      <ProCard tabs={{ items }} classNames={{ body: 'my-body' }} />,
    );

    expect(container.querySelector('.ant-card-body')).toHaveClass('my-body');
    expect(getTabs(container)).not.toHaveClass('my-body');
  });
});
