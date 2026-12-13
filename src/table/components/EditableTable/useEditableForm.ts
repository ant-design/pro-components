import { get, set } from '@rc-component/util';
import type { NamePath } from 'antd/lib/form/interface';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { useEffect, useImperativeHandle, useMemo } from 'react';
import type { ProFormInstance } from '../../../form';
import type { ParamsType } from '../../../provider';
import { useDeepCompareEffect, useRefFunction } from '../../../utils';
import type { EditableFormInstance, EditableProTableProps } from './types';
export function useEditableForm<
  DataType extends object,
  Params extends ParamsType,
  ValueType,
>(
  props: EditableProTableProps<DataType, Params, ValueType>,
  value: readonly DataType[],
  getRowKey: GetRowKey<DataType>,
  formRef: React.MutableRefObject<ProFormInstance | undefined>,
) {
  const { editableFormRef } = props;
  /**
   * 创建编辑 keys 的 Set，用于快速查找
   */
  const createEditingKeysSet = useRefFunction(
    (editingKeys: React.Key[] | undefined): Set<string> => {
      return new Set((editingKeys || []).map((key) => String(key)));
    },
  );

  /**
   * 同步表单值，排除正在编辑的行
   */
  const syncFormValuesExcludingEditing = useRefFunction(
    (
      dataSource: readonly DataType[],
      editingKeysSet: Set<string>,
      namePath?: string[],
    ): void => {
      if (!formRef.current) return;

      if (namePath && namePath.length > 0) {
        // name 模式：需要保留正在编辑的行
        const currentFormValues = formRef.current.getFieldsValue() || {};
        const currentList = get(currentFormValues, namePath) as
          DataType[] | undefined;

        if (currentList && Array.isArray(currentList)) {
          // 构建新的表单值，保留正在编辑的行
          // 使用 Map 优化查找性能，将 O(n²) 降低到 O(n)
          const currentListMap = new Map<string, DataType>();
          currentList.forEach((item, idx) => {
            const key = getRowKey(item, idx);
            currentListMap.set(String(key), item);
          });

          const newList = dataSource.map((item, index) => {
            const key = getRowKey(item, index);
            const keyStr = String(key);

            // 如果该行正在编辑，保留表单中的值
            if (editingKeysSet.has(keyStr)) {
              return currentListMap.get(keyStr) || item;
            }

            return item;
          });

          const newValue = set({}, namePath, newList);
          formRef.current.setFieldsValue(newValue);
        } else {
          const newValue = set({}, namePath, dataSource);
          formRef.current.setFieldsValue(newValue);
        }
      } else {
        // 非 name 模式：直接设置值
        const formValues: Record<string, DataType> = {};
        dataSource.forEach((current, index) => {
          const key = getRowKey(current, index);
          const keyStr = String(key);

          if (!editingKeysSet.has(keyStr)) {
            formValues[keyStr] = current;
          }
        });

        if (Object.keys(formValues).length > 0) {
          formRef.current.setFieldsValue(formValues);
        }
      }
    },
  );

  /**
   * 将数字索引转换为实际的 rowKey（非 name 模式）
   */
  const convertIndexToRowKey = useRefFunction(
    (index: number): string | number => {
      const dataLength = value?.length ?? 0;
      if (index >= dataLength) return index;
      const rowData = value?.[index];
      return getRowKey?.(rowData!, index) as string | number;
    },
  );

  const indexByKey = useMemo(() => {
    const map = new Map<string, number>();
    if (props.name)
      value.forEach((item, index) => {
        const key = getRowKey(item, index)?.toString();
        if (key != null && !map.has(key)) map.set(key, index);
      });
    return map;
  }, [props.name, value, getRowKey]);
  /**
   * 将 rowKey 转换为数字索引（name 模式）
   */
  const convertRowKeyToIndex = useRefFunction(
    (rowKey: string | number): number | string => {
      const dataLength = value?.length ?? 0;
      if (typeof rowKey === 'string' || rowKey >= dataLength) {
        const rowIndex = indexByKey.get(String(rowKey));
        if (rowIndex !== undefined) return rowIndex;
      }
      return rowKey;
    },
  );

  /**
   * 根据不同的模式（name / 非 name）将用户传入的 rowKey 解析为表单可用的 key。
   * - 非 name 模式 + 数字索引 → 转换为实际 rowKey
   * - name 模式 → 将 rowKey 转换为数组索引
   * - 其他情况 → 原样返回
   */
  const resolveRowKey = useRefFunction(
    (inputKey: number | string): string | number => {
      if (typeof inputKey === 'number' && !props.name) {
        return convertIndexToRowKey(inputKey);
      }

      if (props.name) {
        return convertRowKeyToIndex(inputKey);
      }

      return inputKey;
    },
  );

  /**
   * 构建表单字段路径
   */
  const buildFormFieldPath = useRefFunction(
    (rowKey: string | number): NamePath => {
      return [props.name, rowKey?.toString() ?? '']
        .flat(1)
        .filter(Boolean) as NamePath;
    },
  );

  /**
   * 获取一行数据
   */
  const getRowData = useRefFunction(
    (rowIndex: string | number): DataType | undefined => {
      if (rowIndex == null) {
        throw new Error('rowIndex is required');
      }

      const resolvedKey = resolveRowKey(rowIndex);
      const rowKeyName = buildFormFieldPath(resolvedKey);
      return formRef.current?.getFieldValue(rowKeyName) as DataType;
    },
  );

  /**
   * 获取整个表格的数据
   */
  const getRowsData = useRefFunction((): DataType[] | undefined => {
    const rowKeyName = [props.name].flat(1).filter(Boolean) as NamePath;
    // 非 name 模式：rowKeyName 为空，从表单顶层拿所有字段，值是 Record<rowKey, DataType>
    if (rowKeyName.length === 0) {
      const rowData = formRef.current?.getFieldsValue() as
        Record<string, DataType> | undefined;
      if (!rowData) return undefined;
      // getFieldsValue() 返回的永远是对象，按 key 排列后取 values
      return Object.keys(rowData).map((key) => rowData[key]);
    }
    // name 模式：直接取数组
    return formRef.current?.getFieldValue(rowKeyName) as DataType[];
  });

  /**
   * 设置一行数据
   */
  const setRowData = useRefFunction(
    (rowIndex: string | number, data: Partial<DataType>): boolean => {
      if (rowIndex == null) {
        throw new Error('rowIndex is required');
      }

      const resolvedKey = resolveRowKey(rowIndex);
      const rowKeyName = buildFormFieldPath(resolvedKey) as string[];

      const currentRowData = getRowData(rowIndex);
      const newRowData = {
        ...currentRowData,
        ...(data || {}),
      };

      // 在 name 模式下，需要更新整个数组
      if (props.name) {
        const tableName = [props.name].flat(1).filter(Boolean) as NamePath;
        // 优先从 value prop 获取数据（受控模式），否则从表单值获取
        const currentTableData =
          (props.value as DataType[] | undefined) ||
          (formRef.current?.getFieldValue(tableName) as DataType[] | undefined);

        if (Array.isArray(currentTableData)) {
          // 找到要更新的行的索引
          const rowIndexToUpdate =
            typeof resolvedKey === 'number'
              ? resolvedKey
              : currentTableData.findIndex((row, index) => {
                  const rowKey = getRowKey?.(row, index);
                  return (
                    rowKey === resolvedKey ||
                    rowKey?.toString() === resolvedKey?.toString()
                  );
                });

          if (
            rowIndexToUpdate >= 0 &&
            rowIndexToUpdate < currentTableData.length
          ) {
            // 更新数组中的对应行
            const updatedTableData = [...currentTableData];
            updatedTableData[rowIndexToUpdate] = newRowData as DataType;

            // 设置整个数组，使用 set 来构建正确的路径
            // 使用与 syncFormValuesExcludingEditing 相同的路径格式（数组路径）
            // 这样可以确保 getFieldValue 能正确获取值
            const updateValues = set({}, tableName, updatedTableData);
            formRef.current?.setFieldsValue(updateValues);

            // 在受控模式下，触发 onChange
            if (props.controlled && props.onChange) {
              props.onChange(updatedTableData);
            }
          }
        } else {
          // 如果当前没有数据，直接设置单个字段
          const updateValues = set({}, rowKeyName, newRowData);
          formRef.current?.setFieldsValue(updateValues);
        }
      } else {
        // 非 name 模式下，直接设置单个字段
        const updateValues = set({}, rowKeyName, newRowData);
        formRef.current?.setFieldsValue(updateValues);
      }

      return true;
    },
  );

  const validateFields = useRefFunction(
    (
      nameList?: Parameters<ProFormInstance['validateFields']>[0],
      config?: Parameters<ProFormInstance['validateFields']>[1],
    ) => {
      const tableName = [props.name].flat(1).filter(Boolean) as (
        string | number
      )[];
      const normalizedNameList = nameList?.map((name) => {
        const path = (Array.isArray(name) ? name : [name]) as (
          string | number
        )[];
        const alreadyPrefixed = tableName.every(
          (segment, index) => path[index] === segment,
        );
        if (tableName.length > 0 && alreadyPrefixed) return path;

        const [rowKey, ...fieldPath] = path;
        const resolvedKey = resolveRowKey(rowKey);
        return [
          ...(buildFormFieldPath(resolvedKey) as (string | number)[]),
          ...fieldPath,
        ];
      });

      return formRef.current?.validateFields(normalizedNameList, {
        recursive: true,
        ...config,
      });
    },
  );

  // 设置 editableFormRef
  useImperativeHandle(editableFormRef, () => {
    return {
      ...formRef.current,
      validateFields,
      getRowData,
      getRowsData,
      setRowData,
    } as EditableFormInstance<DataType>;
  }, [
    resolveRowKey,
    props.name,
    validateFields,
    getRowData,
    getRowsData,
    setRowData,
  ]);

  /**
   * 受控模式下同步表单值
   * 在受控模式下，即使正在编辑的行也要同步更新，因为数据由外部完全控制
   * 使用深度比较优化性能，避免频繁的序列化操作
   * 注意：只有当 value 明确传递时才同步，避免覆盖表单中的初始值
   */
  useDeepCompareEffect(() => {
    if (!props.controlled || !formRef.current) return;

    // 在受控模式下，只有当 value 明确传递时才同步
    // 避免在 value 为 undefined 时覆盖表单中的初始值
    if (value === undefined) return;

    // 在受控模式下，同步所有值（包括正在编辑的行）
    // 因为数据由外部完全控制，应该同步更新
    try {
      if (props.name) {
        // name 模式：直接设置整个数组
        const namePath = [props.name].flat(1) as string[];
        const newValue = set({}, namePath, value);
        formRef.current.setFieldsValue(newValue);
      } else {
        // 非 name 模式：直接设置值
        const formValues: Record<string, DataType> = {};
        value.forEach((item, index) => {
          const key = getRowKey(item, index);
          const keyStr = String(key);
          formValues[keyStr] = item;
        });

        if (Object.keys(formValues).length > 0) {
          formRef.current.setFieldsValue(formValues);
        }
      }
    } catch (error) {
      console.warn('Failed to sync form values in controlled mode:', error);
    }
  }, [value, props.controlled, props.name, getRowKey]);

  /**
   * 同步表单实例引用
   * 只在 name 模式下且 form 存在时更新
   */
  useEffect(() => {
    if (props.name && props?.editable?.form) {
      formRef.current = props.editable.form;
    }
  }, [props.editable?.form, props.name]);

  const syncAfterChange = useRefFunction((rows: readonly DataType[]) => {
    if (!props.name || !formRef.current) return;
    const keys = createEditingKeysSet(props.editable?.editableKeys);
    syncFormValuesExcludingEditing(
      rows,
      keys,
      [props.name].flat(1).filter(Boolean),
    );
  });
  return syncAfterChange;
}
