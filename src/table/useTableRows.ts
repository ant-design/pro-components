import type { GetRowKey } from 'antd/lib/table/interface';
import React, { useMemo } from 'react';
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
