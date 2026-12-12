import type { ProHelpDataSource } from '@ant-design/pro-components';
import { ProHelp, ProHelpDrawer } from '@ant-design/pro-components';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

describe('ProHelpDrawer 的 drawerProps.onClose', () => {
  const clickPanelClose = () => {
    const icon = document.body.querySelector(
      '.ant-pro-help-actions-item .anticon-close',
    );
    expect(icon).toBeTruthy();
    fireEvent.click(icon!);
  };

  it('点击面板关闭按钮时调用', () => {
    const onClose = vi.fn();
    renderDrawer(<ProHelpDrawer drawerProps={{ open: true, onClose }} />);

    clickPanelClose();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('点击遮罩时调用', () => {
    const onClose = vi.fn();
    renderDrawer(<ProHelpDrawer drawerProps={{ open: true, onClose }} />);

    const mask = document.body.querySelector('.ant-drawer-mask');
    expect(mask).toBeTruthy();
    fireEvent.click(mask!);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('按下 Esc 时调用', () => {
    const onClose = vi.fn();
    renderDrawer(<ProHelpDrawer drawerProps={{ open: true, onClose }} />);

    fireEvent.keyDown(document, { key: 'Escape', keyCode: 27 });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('受控写法 drawerProps={{ open, onClose }} 下可以关闭', async () => {
    const Host = () => {
      const [open, setOpen] = useState(true);
      return (
        <ProHelp dataSource={dataSource}>
          <ProHelpDrawer
            drawerProps={{
              open,
              onClose: () => setOpen(false),
            }}
          />
        </ProHelp>
      );
    };
    render(<Host />);
    expect(document.body.querySelector('.ant-drawer-open')).toBeTruthy();

    clickPanelClose();

    await waitFor(() => {
      expect(document.body.querySelector('.ant-drawer-open')).toBeFalsy();
    });
  });

  it('文档示例的写法 drawerProps={{ open, afterOpenChange }} 下仍然可以关闭', async () => {
    const Host = () => {
      const [open, setOpen] = useState(true);
      return (
        <ProHelp dataSource={dataSource}>
          <ProHelpDrawer
            drawerProps={{
              open,
              afterOpenChange: (next) => setOpen(!!next),
            }}
          />
        </ProHelp>
      );
    };
    render(<Host />);
    expect(document.body.querySelector('.ant-drawer-open')).toBeTruthy();

    clickPanelClose();

    await waitFor(() => {
      expect(document.body.querySelector('.ant-drawer-open')).toBeFalsy();
    });
  });
});
