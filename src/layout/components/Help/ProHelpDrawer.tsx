import { useControlledState } from '@rc-component/util';
import type { DrawerProps } from 'antd';
import { Drawer } from 'antd';
import React, { useCallback } from 'react';
import type { ProHelpPanelProps } from './ProHelpPanel';
import { ProHelpPanel } from './ProHelpPanel';

type DrawerCloseEvent = Parameters<NonNullable<DrawerProps['onClose']>>[0];

export type ProHelpDrawerProps = {
  /**
   * Ant Design Drawer 组件的 Props，可以传递一些选项，如位置、大小、关闭方式等等。
   */
  drawerProps: DrawerProps;
} & Omit<ProHelpPanelProps, 'onClose'>;

/**
 * 渲染一个抽屉，其中显示了一个 ProHelpPanel。
 * @param drawerProps 要传递给 Drawer 组件的属性。
 * @param props 要传递给 ProHelpPanel 组件的属性。
 */
export const ProHelpDrawer: React.FC<ProHelpDrawerProps> = ({
  drawerProps,
  ...props
}) => {
  const [drawerOpen, setDrawerOpenInner] = useControlledState<boolean>(
    false,
    drawerProps.open,
  );
  const setDrawerOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      setDrawerOpenInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: boolean) => boolean)(prev)
            : updater;
        drawerProps.afterOpenChange?.(next);
        return next;
      });
    },
    [drawerProps.afterOpenChange],
  );
  // 面板关闭按钮与 antd 自身的关闭（遮罩 / Esc）走同一个出口：先收起抽屉，
  // 再通知 drawerProps.onClose，受控写法靠它同步 open
  const closeDrawer = (event: DrawerCloseEvent) => {
    setDrawerOpen(false);
    drawerProps.onClose?.(event);
  };
  return (
    <Drawer
      closeIcon={null}
      styles={{
        header: {
          display: 'none',
        },
        body: {
          padding: 0,
        },
      }}
      mask={{ closable: true }}
      {...drawerProps}
      size={drawerProps.size ?? 720}
      open={drawerOpen}
      onClose={closeDrawer}
      afterOpenChange={(open) => {
        setDrawerOpen(open);
      }}
    >
      <ProHelpPanel
        {...props}
        onClose={closeDrawer}
        // 抽屉内默认无边框；显式传入的 variant 优先
        variant={props.variant ?? 'borderless'}
      />
    </Drawer>
  );
};
