import { get } from '@rc-component/util';
import { Form } from 'antd';
import type { NamePath } from 'antd/lib/form/interface';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { useMemo } from 'react';
import type { ProFormInstance } from '../../../form';
import type { ParamsType } from '../../../provider';
import { getFieldPropsOrFormItemProps } from '../../../utils';
import type { EditableProTableProps } from './types';
/** Registers validation rules without mounting the full editor control. */
const VirtualValidationControl: React.FC = () => null;

export function useVirtualValidation<
  DataType extends object,
  Params extends ParamsType,
  ValueType,
>(
  props: EditableProTableProps<DataType, Params, ValueType>,
  value: readonly DataType[],
  getRowKey: GetRowKey<DataType>,
  formRef: React.MutableRefObject<ProFormInstance | undefined>,
) {
  const form = Form.useFormInstance();
  const keys = props.editable?.editableKeys;
  const editing = useMemo(
    () =>
      props.virtual && keys?.length ? new Set(keys.map(String)) : undefined,
    [props.virtual, keys],
  );
  // Virtual tables unmount rows outside the viewport. Ant Design Form also
  // unregisters those Form.Item entities, so validateFields would otherwise
  // validate only the visible rows. Keep lightweight, DOM-free field entities
  // for ruled editable cells while virtual scrolling is enabled (#9553).

  if (!props.virtual) return null;
  const validationColumns = props.columns?.flatMap((column, columnIndex) => {
    if (
      column.dataIndex == null ||
      column.hideInTable ||
      column.valueType === 'option' ||
      column.editable === false ||
      !column.formItemProps
    )
      return [];
    if (
      typeof column.formItemProps !== 'function' &&
      !column.formItemProps.rules?.length
    )
      return [];
    return [
      {
        column,
        columnIndex,
        fieldPath: [column.dataIndex].flat(1) as (string | number)[],
      },
    ];
  });
  if (!validationColumns?.length) return null;
  const prefix = [props.name]
    .flat(1)
    .filter((key) => key != null) as React.Key[];
  return value.flatMap((record, rowIndex) => {
    const recordKey = getRowKey(record, rowIndex);
    if (editing && !editing.has(String(recordKey))) return [];
    return validationColumns.flatMap(({ column, columnIndex, fieldPath }) => {
      if (
        typeof column.editable === 'function' &&
        column.editable(get(record, fieldPath), record, rowIndex) === false
      )
        return [];
      const resolvedForm = formRef.current || form;
      const resolvedFormItemProps = getFieldPropsOrFormItemProps(
        column.formItemProps,
        resolvedForm,
        {
          ...column,
          rowKey: props.name ? rowIndex : recordKey,
          rowIndex,
          isEditable: true,
        },
      );
      if (!resolvedFormItemProps?.rules?.length) return [];

      const fieldName = [
        ...prefix,
        props.name ? rowIndex.toString() : recordKey.toString(),
        ...fieldPath,
      ];

      return (
        <Form.Item
          key={`virtual-validation-${fieldName.join('-')}-${columnIndex}`}
          name={fieldName as NamePath}
          rules={resolvedFormItemProps.rules}
          preserve
          noStyle
        >
          <VirtualValidationControl />
        </Form.Item>
      );
    });
  });
}
