import { Table } from 'antd';
import { useMemo } from 'react';
import { useDeepCompareEffectDebounce } from '../utils';
import { genColumnKey } from './utils';
import { columnSort } from './utils/columnSort';
import {
  genProColumnToColumn,
  type TableColumnContext,
} from './utils/genProColumnToColumn';

export function useTableColumns<T extends object>(
  propsColumns: Parameters<typeof genProColumnToColumn<T>>[0]['columns'],
  context: TableColumnContext<T>,
) {
  const {
    counter,
    columnEmptyText,
    type,
    rowKey,
    childrenColumnName,
    editableUtils,
    editableConfig,
    marginSM,
    proFilter,
    proSort,
  } = context;
  const tableColumn = useMemo(() => {
    const generatedColumns = genProColumnToColumn<T>({
      columns: propsColumns,
      context,
    });
    // Table.EXPAND_COLUMN / Table.SELECTION_COLUMN are identity markers used by
    // antd and therefore cannot be cloned just to attach a sortable index. Sort
    // regular columns, then put them back into the non-marker slots so explicit
    // marker positions in `columns` remain unchanged (#8913).
    const sortedRegularColumns = generatedColumns
      .filter(
        (column) =>
          column !== Table.EXPAND_COLUMN && column !== Table.SELECTION_COLUMN,
      )
      .sort(columnSort(counter.columnsMap ?? {}));
    let regularIndex = 0;
    return generatedColumns.map((column) => {
      if (column === Table.EXPAND_COLUMN || column === Table.SELECTION_COLUMN) {
        return column;
      }
      return sortedRegularColumns[regularIndex++];
    });
  }, [
    propsColumns,
    counter?.sortKeyColumns,
    counter?.columnsMap,
    columnEmptyText,
    type,
    rowKey,
    childrenColumnName,
    marginSM,
    editableUtils.editableKeys,
    editableConfig,
    proFilter,
    proSort,
  ]);

  /** Table Column 变化的时候更新一下，这个参数将会用于渲染 */
  useDeepCompareEffectDebounce(
    () => {
      if (tableColumn && tableColumn.length > 0) {
        // 重新生成key的字符串用于排序
        const columnKeys = tableColumn.map((item) =>
          genColumnKey(item.key, item.index),
        );
        counter.setSortKeyColumns(columnKeys);
      }
    },
    [tableColumn],
    ['render', 'formItemRender'],
    100,
  );

  return tableColumn;
}
