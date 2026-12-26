import type { TableProps } from 'antd';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { useEffect, useMemo, useState } from 'react';
import type { ParamsType } from '../provider';
import { editableRowByKey, recordKeyToString } from '../utils';
import type { ProTableProps } from './typing';

export function getEditableDataSource<T>({
  dataSource,
  editableUtils,
  pagination,
  getRowKey,
  childrenColumnName,
}: {
  dataSource: T[] | undefined;
  editableUtils: {
    newLineRecord?: {
      options?: {
        position?: 'top' | 'bottom' | string;
        parentKey?: React.Key | React.Key[];
        recordKey?: React.Key | React.Key[];
      };
      defaultValue?: T;
    };
  };
  pagination: ProTableProps<T, ParamsType>['pagination'];
  getRowKey: GetRowKey<T>;
  childrenColumnName?: string;
}): T[] {
  const baseData = dataSource ?? [];
  const newLineConfig = editableUtils?.newLineRecord;
  const defaultValue = newLineConfig?.defaultValue;

  if (!newLineConfig || !defaultValue) {
    return baseData;
  }

  const { options: newLineOptions } = newLineConfig;
  const childrenName = childrenColumnName || 'children';

  if (newLineOptions?.parentKey != null) {
    const newRow = {
      ...defaultValue,
      map_row_parentKey: recordKeyToString(
        newLineOptions.parentKey,
      )?.toString(),
    };
    const actionProps = {
      data: baseData,
      getRowKey,
      row: newRow,
      key: newLineOptions?.recordKey ?? getRowKey(newRow as T, -1),
      childrenColumnName: childrenName,
    };

    return editableRowByKey(
      actionProps,
      newLineOptions?.position === 'top' ? 'top' : 'update',
    );
  }

  if (newLineOptions?.position === 'top') {
    return [defaultValue, ...baseData];
  }

  const pageConfig =
    pagination && typeof pagination === 'object' ? pagination : undefined;

  if (pageConfig?.current && pageConfig?.pageSize) {
    if (pageConfig.pageSize > baseData.length) {
      return [...baseData, defaultValue];
    }
    const insertIndex = pageConfig.current * pageConfig.pageSize - 1;
    const result = baseData.slice();
    result.splice(insertIndex, 0, defaultValue);
    return result;
  }

  return [...baseData, defaultValue];
}

export function useRowKey<T extends object>({
  rowKey,
  name,
}: {
  rowKey: ProTableProps<T, ParamsType>['rowKey'];
  name: ProTableProps<T, ParamsType>['name'];
}): GetRowKey<T> {
  return useMemo(() => {
    if (typeof rowKey === 'function') {
      return rowKey;
    }
    return (record: T, index?: number) => {
      if (index === -1) {
        return (record as Record<string, unknown>)?.[
          rowKey as string
        ] as React.Key;
      }
      if (name) {
        return index?.toString() ?? '';
      }
      return (
        ((record as Record<string, unknown>)?.[
          rowKey as string
        ] as React.Key) ??
        index?.toString() ??
        ''
      );
    };
  }, [name, rowKey]);
}

// rc-table reads defaultExpandAllRows only on mount. A request-backed table
// often mounts empty, so defer that one initialization to its first page.
export function useRequestExpansion<T extends object>(
  props: Pick<
    TableProps<T>,
    | 'expandable'
    | 'expandedRowKeys'
    | 'defaultExpandedRowKeys'
    | 'onExpandedRowsChange'
  >,
  rows: readonly T[],
  getRowKey: GetRowKey<T>,
  hasRequest: boolean,
): TableProps<T>['expandable'] {
  const { expandable } = props;
  const shouldExpand =
    hasRequest &&
    expandable?.defaultExpandAllRows &&
    expandable.expandedRowKeys == null &&
    expandable.defaultExpandedRowKeys == null &&
    props.expandedRowKeys == null &&
    props.defaultExpandedRowKeys == null;
  const [deferred] = useState(() => shouldExpand && rows.length === 0);
  const [keys, setKeys] = useState<readonly React.Key[]>();
  const childrenKey = expandable?.childrenColumnName || 'children';
  const active = deferred && shouldExpand;
  const initialKeys = useMemo(() => {
    if (!active || keys || !rows.length) return;
    const result: React.Key[] = [];
    const visit = (items: readonly T[]) => {
      items.forEach((row, index) => {
        result.push(getRowKey(row, index));
        const children = (row as Record<string, unknown>)[childrenKey];
        if (Array.isArray(children)) visit(children);
      });
    };
    visit(rows);
    return result;
  }, [active, keys, rows, getRowKey, childrenKey]);

  useEffect(() => {
    if (initialKeys) setKeys((current) => current ?? initialKeys);
  }, [initialKeys]);

  if (!active || !(keys ?? initialKeys)) return expandable;
  return {
    ...expandable,
    expandedRowKeys: keys ?? initialKeys,
    onExpandedRowsChange(next) {
      setKeys(next);
      if (expandable?.onExpandedRowsChange)
        expandable.onExpandedRowsChange(next);
      else props.onExpandedRowsChange?.([...next]);
    },
  };
}
