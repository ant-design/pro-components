import type { ProHelpDataSource } from '@ant-design/pro-components';
import { ProHelp, ProHelpDrawer } from '@ant-design/pro-components';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
});

const dataSource: ProHelpDataSource[] = [
  {
    title: '常见问题',
    key: 'default',
    children: [
      {
        title: '如何开始？',
        key: '1',
        children: [{ valueType: 'text', children: '文本' }],
      },
    ],
  },
];

/** 抽屉通过 portal 渲染在 body 上 */
const getDrawerCard = () =>
  document.body.querySelector('.ant-drawer .ant-card');

const renderDrawer = (node: React.ReactElement) =>
  render(<ProHelp dataSource={dataSource}>{node}</ProHelp>);

describe('ProHelpDrawer 面板的 variant', () => {
  it('未传时保持抽屉内的无边框', () => {
    renderDrawer(<ProHelpDrawer drawerProps={{ open: true }} />);

    expect(getDrawerCard()?.classList.contains('ant-card-bordered')).toBe(
      false,
    );
  });

  it('显式传入的 variant 生效', () => {
    renderDrawer(
      <ProHelpDrawer drawerProps={{ open: true }} variant="outlined" />,
    );

    expect(getDrawerCard()?.classList.contains('ant-card-bordered')).toBe(true);
  });
});
