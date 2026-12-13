import { get } from '@rc-component/util';
import type React from 'react';
import { useDebounceFn } from '../hooks/useDebounceFn';
import { useRefFunction } from '../hooks/useRefFunction';
import { recordKeyToString } from './keys';
import { updateEditableRows } from './rows';
import type { EditableArrayProps, EditSession, NewLineConfig } from './types';

export function useValuesChange<RecordType>(
  props: EditableArrayProps<RecordType>,
  {
    dataSourceKeyIndexMapRef,
    newLineRecordCache,
    editableKeys,
    findRecordByKey,
    normalizeRowDateValues,
  }: Pick<
    EditSession<RecordType>,
    'dataSourceKeyIndexMapRef' | 'editableKeys'
  > & {
    newLineRecordCache?: NewLineConfig<RecordType>;
    findRecordByKey: (
      key: React.Key,
      records?: RecordType[],
    ) => RecordType | null;
    normalizeRowDateValues: (row: RecordType) => RecordType;
  },
) {
  const propsOnValuesChange = useDebounceFn(
    async (row: RecordType, rows: RecordType[]) => {
      props.onValuesChange?.(row, rows);
    },
    64,
  );

  /**
   * 构建表单字段路径
   */
  const buildFormFieldPath = useRefFunction((recordKey: string): string[] => {
    return [props.tableName || '', recordKey]
      .flat(1)
      .filter((key) => key || key === 0) as string[];
  });

  /**
   * 更新数据源中的编辑行
   */
  const updateDataSourceWithEditableRows = useRefFunction(
    (
      dataSource: RecordType[],
      values: Record<string, unknown>,
    ): RecordType[] => {
      const edits = new Map<string, RecordType>();

      editableKeys?.forEach((eachRecordKey) => {
        if (newLineRecordCache?.options.recordKey === eachRecordKey) {
          return;
        }

        const recordKey = eachRecordKey.toString();
        const fieldPath = buildFormFieldPath(recordKey);
        const editRow = get(values, fieldPath);

        if (!editRow) {
          return;
        }

        edits.set(recordKey, normalizeRowDateValues(editRow));
      });
      return updateEditableRows(
        dataSource,
        props.getRowKey,
        props.childrenColumnName || 'children',
        edits,
      );
    },
  );
  /**
   * 获取当前编辑的行数据
   */
  const getCurrentEditRow = useRefFunction(
    (
      value: Record<string, unknown>,
      values: Record<string, unknown>,
      dataSource: RecordType[],
    ): RecordType => {
      const valueKeys = Object.keys(value || {});
      if (valueKeys.length === 0) {
        return newLineRecordCache?.defaultValue || ({} as RecordType);
      }

      const recordKey = valueKeys.pop()?.toString() || '';
      if (!recordKey) {
        return newLineRecordCache?.defaultValue || ({} as RecordType);
      }

      const fieldPath = buildFormFieldPath(recordKey);
      const newLineRecordData = normalizeRowDateValues({
        ...newLineRecordCache?.defaultValue,
        ...get(values, fieldPath),
      } as RecordType);

      const existsInDataSource = dataSourceKeyIndexMapRef.current.has(
        recordKeyToString(recordKey),
      );

      if (existsInDataSource) {
        // #7859/#8861 递归查找（含嵌套 children），子行也能拿到完整业务字段（如 id）。
        // 注意：必须查 updateDataSourceWithEditableRows 处理后的 dataSource，
        // 否则拿到的还是旧值（比输入慢一个 debounce 周期）
        const foundRow = findRecordByKey(recordKey, dataSource);
        return foundRow || newLineRecordData;
      }

      return newLineRecordData;
    },
  );

  const onValuesChange = useRefFunction(
    (value: Record<string, unknown>, values: Record<string, unknown>) => {
      if (!props.onValuesChange) {
        return;
      }

      const updatedDataSource = updateDataSourceWithEditableRows(
        props.dataSource,
        values,
      );
      const editRow = getCurrentEditRow(value, values, updatedDataSource);

      propsOnValuesChange.run(editRow, updatedDataSource);
    },
  );

  return onValuesChange;
}
