import type { TableColumnType } from 'antd';
import type { Key } from 'react';
import React from 'react';
import type { ActionType } from '.';
import Toolbar from './components/ToolBar';
import type { ProTableProps } from './typing';

export type TableToolbarProps<T extends object> = {
  toolBarRender: ProTableProps<T, unknown, unknown>['toolBarRender'];
  headerTitle: ProTableProps<T, unknown, unknown>['headerTitle'];
  hideToolbar: boolean;
  selectedRows: T[];
  selectedRowKeys: (string | number | Key)[] | undefined;
  tableColumn: (TableColumnType<T> & { index?: number })[];
  tooltip: ProTableProps<T, unknown, unknown>['tooltip'];
  toolbar: ProTableProps<T, unknown, unknown>['toolbar'];
  isInlineFilter: boolean;
  searchNode: React.ReactNode;
  options: ProTableProps<T, unknown, unknown>['options'];
  optionsRender: ProTableProps<T, unknown, unknown>['optionsRender'];
  actionRef: React.MutableRefObject<ActionType | undefined>;
  setFormSearch: (value: Record<string, unknown> | undefined) => void;
  formSearch: Record<string, unknown> | undefined;
};

export function TableToolbar<T extends object>(
  props: TableToolbarProps<T>,
): React.ReactNode {
  const {
    toolBarRender,
    headerTitle,
    hideToolbar,
    selectedRows,
    selectedRowKeys,
    tableColumn,
    tooltip,
    toolbar,
    isInlineFilter,
    searchNode,
    options,
    optionsRender,
    actionRef,
    setFormSearch,
    formSearch,
  } = props;

  if (toolBarRender === false) {
    return null;
  }
  return (
    <Toolbar<T>
      headerTitle={headerTitle}
      hideToolbar={hideToolbar}
      selectedRows={selectedRows}
      selectedRowKeys={selectedRowKeys!}
      tableColumn={tableColumn}
      tooltip={tooltip}
      toolbar={toolbar}
      onFormSearchSubmit={(newValues) => {
        setFormSearch({
          ...(formSearch || {}),
          ...newValues,
        });
      }}
      searchNode={isInlineFilter ? searchNode : null}
      options={options}
      optionsRender={optionsRender}
      actionRef={actionRef}
      toolBarRender={toolBarRender}
    />
  );
}
