import { useControlledState } from '@rc-component/util';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { Key, useCallback, useEffect, useMemo } from 'react';
import type { ParamsType } from '../provider';
import { useRefFunction } from '../utils';
import useLazyKVMap from '../utils/useLazyKVMap';
import type { ProTableProps, TableRowSelection } from './typing';

const EMPTY_ROWS: never[] = [];

export function useTableSelection<T extends object>(
  propsRowSelection: ProTableProps<T, ParamsType>['rowSelection'],
  dataSource: T[] | undefined,
  getRowKey: GetRowKey<T>,
  childrenColumnName = 'children',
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
  const [getRecordByKey] = useLazyKVMap(
    selectionEnabled && dataSource ? dataSource : EMPTY_ROWS,
    childrenColumnName,
    getRowKey,
  );
  // Retain only selected records across pages. Always prefer a fresh row
  // from the current page and keep the caller's key order (including 0).
  const previous = React.useRef<Map<React.Key, T>>();
  const { selectedRows, records } = useMemo(() => {
    const rows: T[] = [];
    const next = new Map<React.Key, T>();
    if (selectionEnabled) {
      selectedRowKeys?.forEach((key) => {
        const row = getRecordByKey(key) ?? previous.current?.get(key);
        if (row !== undefined) {
          rows.push(row);
          next.set(key, row);
        }
      });
    }
    return { selectedRows: rows, records: next };
  }, [getRecordByKey, selectedRowKeys, selectionEnabled]);

  useEffect(() => {
    previous.current = records;
  }, [records]);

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

  return { onCleanSelected, selectedRowKeys, selectedRows, rowSelection };
}
