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
  const pending = React.useRef<{
    before: readonly React.Key[];
    rows: Map<React.Key, T>;
  }>();
  const previous = React.useRef<Map<React.Key, T>>();
  const { selectedRows, records } = useMemo(() => {
    const rows: T[] = [];
    const next = new Map<React.Key, T>();
    if (selectionEnabled) {
      selectedRowKeys?.forEach((key) => {
        const row =
          getRecordByKey(key) ??
          previous.current?.get(key) ??
          pending.current?.rows.get(key);
        if (row !== undefined) {
          rows.push(row);
          next.set(key, row);
        }
      });
    }
    return { selectedRows: rows, records: next };
  }, [getRecordByKey, selectedRowKeys, selectionEnabled]);

  useEffect(() => {
    if (selectionEnabled) {
      previous.current = records;
      // A controlled parent may change the page and commit its selected
      // keys later. A page-only render does not acknowledge the event.
      const before = pending.current?.before;
      if (
        before &&
        (before.length !== (selectedRowKeys?.length ?? 0) ||
          before.some((key, index) => key !== selectedRowKeys?.[index]))
      ) {
        pending.current = undefined;
      } else if (pending.current) {
        // Pending rows can themselves refresh before the keys arrive.
        const snapshot = pending.current.rows;
        for (const key of snapshot.keys()) {
          const row = getRecordByKey(key);
          if (row !== undefined) snapshot.set(key, row);
        }
      }
    }
  }, [records, selectionEnabled, selectedRowKeys, getRecordByKey]);

  /** 清空所有的选中项 */
  const onCleanSelected = useRefFunction(() => {
    pending.current = undefined;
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
      // A parent may synchronously change pages in onChange, before the
      // newly selected keys have committed. Keep this event's rows available
      // without discarding the previous controlled selection.
      const snapshot = new Map<React.Key, T>();
      for (const key of keys) {
        if (previous.current?.has(key)) continue;
        const row = getRecordByKey(key);
        if (row !== undefined) snapshot.set(key, row);
      }
      pending.current = { before: selectedRowKeys ?? [], rows: snapshot };
      if (propsRowSelection && propsRowSelection.onChange) {
        propsRowSelection.onChange(keys, rows, info);
      }
      setSelectedRowKeys(keys);
    },
    [propsRowSelection, setSelectedRowKeys, getRecordByKey, selectedRowKeys],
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
