import { ProCard } from '@ant-design/pro-components';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
});

const tabs = {
  className: 'my-tabs',
  style: { marginBlockStart: 8 },
  items: [{ key: 'a', label: 'A', children: '内容' }],
};

const getTabs = (container: HTMLElement) => {
  const node = container.querySelector('.ant-tabs');
  expect(node).toBeTruthy();
  return node!;
};

describe('ProCard tabs 透传属性', () => {
  it('antd 路径：保留 tabs.className 与 tabs.style', () => {
    const { container } = render(<ProCard tabs={tabs} />);

    const node = getTabs(container);
    expect(node).toHaveClass('ant-pro-card-tabs');
    expect(node).toHaveClass('my-tabs');
    expect(node).toHaveStyle({ marginBlockStart: '8px' });
  });

  it('legacy 路径（ghost）：同样保留', () => {
    const { container } = render(<ProCard ghost tabs={tabs} />);

    const node = getTabs(container);
    expect(node).toHaveClass('ant-pro-card-tabs');
    expect(node).toHaveClass('my-tabs');
    expect(node).toHaveStyle({ marginBlockStart: '8px' });
  });
});
