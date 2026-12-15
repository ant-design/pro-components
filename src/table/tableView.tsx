import React, { Key } from 'react';
import type { ParamsType } from '../provider';
import Alert from './components/Alert';
import type { ProTableProps } from './typing';

export function getTableCardBodyStyle({
  propsCardProps,
  notNeedCardDom,
  name,
  hideToolbar,
  toolbarDom,
}: {
  propsCardProps: ProTableProps<unknown, ParamsType>['cardProps'];
  notNeedCardDom: boolean;
  name: ProTableProps<unknown, ParamsType>['name'];
  hideToolbar: boolean;
  toolbarDom: React.ReactNode;
}): React.CSSProperties {
  // cardProps === false 或存在 name 的场景不需要额外 padding 处理
  if (propsCardProps === false || notNeedCardDom || !!name) {
    return {};
  }

  // 显式隐藏 toolbar 时，统一不留 padding（避免误用 paddingBlockStart）
  if (hideToolbar) {
    return { padding: 0 };
  }

  // 有 toolbar 的场景，需要让 ProCard body 顶部与 toolbar 对齐
  if (toolbarDom) {
    return { paddingBlockStart: 0 };
  }

  return { padding: 0 };
}

export function useAlertDom<T extends object>({
  propsRowSelection,
  selectedRowKeys,
  selectedRows,
  onCleanSelected,
  tableAlertOptionRender,
  tableAlertRender,
}: {
  propsRowSelection: ProTableProps<T, ParamsType>['rowSelection'];
  selectedRowKeys: (string | number | Key)[] | undefined;
  selectedRows: T[];
  onCleanSelected: () => void;
  tableAlertOptionRender: ProTableProps<
    T,
    ParamsType
  >['tableAlertOptionRender'];
  tableAlertRender: ProTableProps<T, ParamsType>['tableAlertRender'];
}): React.ReactNode {
  if (propsRowSelection === false) {
    return null;
  }
  return (
    <Alert<T>
      selectedRowKeys={selectedRowKeys!}
      selectedRows={selectedRows}
      onCleanSelected={onCleanSelected}
      alertOptionRender={tableAlertOptionRender}
      alertInfoRender={tableAlertRender}
      alwaysShowAlert={propsRowSelection?.alwaysShowAlert}
    />
  );
}
