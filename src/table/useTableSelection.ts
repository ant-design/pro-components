import { useControlledState } from '@rc-component/util';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { Key, useCallback, useEffect, useMemo } from 'react';
import type { ParamsType } from '../provider';
import { useRefFunction } from '../utils';
import type { ProTableProps, TableRowSelection } from './typing';

export function useTableSelection<T>(
  propsRowSelection: ProTableProps<T, ParamsType>['rowSelection'],
  dataSource: T[] | undefined,
  getRowKey: GetRowKey<T>,
) {
  /** 单选多选的相关逻辑 */
  const [selectedRowKeys, setSelectedRowKeys] = useControlledState<
    (string | number)[] | Key[] | undefined
  >(
    propsRowSelection
      ? propsRowSelection?.defaultSelectedRowKeys || []
      : undefined,
    propsRowSelection ? propsRowSelection.selectedRowKeys : undefined,
  );

  const selectionEnabled = !!propsRowSelection;
  /** SelectedRowKeys受控处理selectRows */
  const preserveRecordsRef = React.useRef(new Map<React.Key, T>());

  const currentRows = useMemo(() => {
    const rows = new Map<React.Key, T>();
    if (selectionEnabled) {
      dataSource?.forEach((row) => rows.set(getRowKey(row, -1), row));
    }
    return rows;
  }, [dataSource, getRowKey, selectionEnabled]);

  useEffect(() => {
    currentRows.forEach((row, key) => preserveRecordsRef.current.set(key, row));
  }, [currentRows]);

  /** 清空所有的选中项 */
  const onCleanSelected = useRefFunction(() => {
    if (propsRowSelection && propsRowSelection.onChange) {
      propsRowSelection.onChange([], [], {
        type: 'none',
      });
    }
    setSelectedRowKeys([]);
  });

  /** 行选择相关的问题 */
  const handleRowSelectionChange = useCallback(
    (
      keys: React.Key[],
      rows: T[],
      info: Parameters<
        NonNullable<NonNullable<TableRowSelection<T>>['onChange']>
      >[2],
    ) => {
      if (propsRowSelection && propsRowSelection.onChange) {
        propsRowSelection.onChange(keys, rows, info);
      }
      setSelectedRowKeys(keys);
    },
    [propsRowSelection, setSelectedRowKeys],
  );

  const rowSelection = useMemo((): TableRowSelection<T> | undefined => {
    if (propsRowSelection === false) return undefined;
    return {
      selectedRowKeys,
      ...propsRowSelection,
      onChange: handleRowSelectionChange,
    };
  }, [handleRowSelectionChange, propsRowSelection, selectedRowKeys]);

  const selectedRows = useMemo(() => {
    const rows: T[] = [];
    selectedRowKeys?.forEach((key) => {
      const row = currentRows.get(key) ?? preserveRecordsRef.current.get(key);
      if (row !== undefined) rows.push(row);
    });
    return rows;
  }, [currentRows, selectedRowKeys]);

  return { onCleanSelected, selectedRowKeys, selectedRows, rowSelection };
}
