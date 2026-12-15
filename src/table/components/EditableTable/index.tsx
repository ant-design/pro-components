import { get, useControlledState } from '@rc-component/util';
import { Form } from 'antd';
import type { NamePath } from 'antd/lib/form/interface';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import ProForm, { ProFormDependency, ProFormInstance } from '../../../form';
import type { ParamsType } from '../../../provider';
import { useIntl } from '../../../provider';
import { isDeepEqualReact, useRefFunction } from '../../../utils';
import ProTable from '../../Table';
import type { ActionType } from '../../typing';
import type { DragSortProps } from '../DragSortTable';
import DragSortTable from '../DragSortTable';
import type { EditableProTableProps } from './types';
import {
  EditableTableActionContext,
  RecordCreator,
  useCreatorButton,
} from './useCreatorButton';
import { useEditableForm } from './useEditableForm';
import { useMoveRecord } from './useMoveRecord';
import { useVirtualValidation } from './useVirtualValidation';
export type {
  EditableFormInstance,
  EditableProTableProps,
  RecordCreatorProps,
} from './types';
function EditableTableValueChangeEffect<DataType>({
  list,
  initialValue,
  onValuesChange,
}: {
  list?: DataType[];
  initialValue: readonly DataType[];
  onValuesChange?: (
    record: DataType | undefined,
    dataSource: DataType[],
  ) => void;
}) {
  const preData = useRef<readonly DataType[]>(initialValue);

  useEffect(() => {
    if (!list || !Array.isArray(list)) {
      preData.current = initialValue;
      return;
    }

    const changeIndex = list.findIndex(
      (item, index) => !isDeepEqualReact(item, preData.current[index]),
    );
    if (changeIndex !== -1) onValuesChange?.(list[changeIndex], list);
    preData.current = list;
  }, [initialValue, list, onValuesChange]);

  return null;
}

/**
 * 可以直接放到 Form 中的可编辑表格
 * A React component that is used to create a table.
 * @param props
 */
function EditableTable<
  DataType extends object,
  Params extends ParamsType = ParamsType,
  ValueType = 'text',
>(props: EditableProTableProps<DataType, Params, ValueType>) {
  const intl = useIntl();
  const {
    onTableChange,
    maxLength,
    formItemProps: _formItemProps,
    recordCreatorProps,
    rowKey,
    controlled: _controlled,
    defaultValue,
    onChange: _onChange,
    editableFormRef: _editableFormRef,
    dragSortKey,
    dragSortHandlerRender,
    onDragSortEnd,
    autoFocus: _autoFocus,
    ...rest
  } = props;

  const actionRef = useRef<ActionType>();
  const formRef = useRef<ProFormInstance>();
  const form = Form.useFormInstance();

  // 设置 ref
  // actionRef 是 useRef 返回的稳定对象，其引用永远不变，
  // 将 actionRef.current 放入 deps 无效（ref 变化不触发 effect），应使用空数组。
  useImperativeHandle(rest.actionRef, () => actionRef.current, []);

  // 在 name 模式下，如果没有传递 value prop，尝试从表单值中获取初始值
  const getInitialValue = () => {
    if (props.value) {
      return props.value;
    }
    if (defaultValue) {
      return defaultValue;
    }
    // 如果使用了 name 且没有 value，尝试从表单获取初始值
    if (props.name && form) {
      const namePath = [props.name].flat(1).filter(Boolean) as NamePath;
      const formValue = form.getFieldValue(namePath);
      if (Array.isArray(formValue)) {
        return formValue;
      }
    }
    return [];
  };

  const [value, setValueInner] = useControlledState<readonly DataType[]>(
    getInitialValue,
    props.value,
  );
  // useRefFunction 等价于 useCallback(fn, [])，引用永远稳定，项目统一约定
  const setValue = useRefFunction(
    (
      updater:
        | readonly DataType[]
        | ((prev: readonly DataType[]) => readonly DataType[]),
    ) => {
      // setValue 仅负责更新内部数据状态，不触发任何 onChange 副作用：
      //   受控模式的 onChange 由 handleValuesChange 在表单值变化时触发
      //   非受控模式的 onChange 由 onDataSourceChange 回调在行保存/删除后触发
      // 这样保证每次用户操作 onChange 只被调用一次，符合 React 纯函数规范。
      setValueInner(
        updater as
          | readonly DataType[]
          | ((prev: readonly DataType[]) => readonly DataType[]),
      );
    },
  );

  const getRowKey = React.useMemo<
    GetRowKey<DataType>
  >((): GetRowKey<DataType> => {
    if (typeof rowKey === 'function') {
      return rowKey;
    }
    return (record: DataType, index?: number) =>
      (record as Record<string, React.Key>)[rowKey as string] ?? index!;
  }, [rowKey]);

  const syncAfterChange = useEditableForm(props, value, getRowKey, formRef);
  const { position } = recordCreatorProps || {};
  const isTop = position === 'top';

  const { buttonRenderProps } = useCreatorButton<DataType>({
    recordCreatorProps,
    maxLength,
    value,
    intl,
    isTop,
    columnsLength: rest.columns?.length,
    tableViewRender: props.tableViewRender,
  });

  /** 受控模式在字段变更时同步值，非受控模式由 onDataSourceChange 通知。 */
  const handleValuesChange = useRefFunction(
    (r: DataType | undefined, dataSource: DataType[]) => {
      props.editable?.onValuesChange?.(r, dataSource);
      props.onValuesChange?.(dataSource, r);

      // 在受控模式下，当表单值变化时也应该触发 onChange
      // 这样外部可以同步更新 value，实现真正的受控
      if (props.controlled && props?.onChange) {
        props.onChange(dataSource);
      }
      // 非受控模式下，onChange 应该在 onDataSourceChange 中触发
      // 这样可以确保数据已经正确更新
    },
  );

  const handleDragSortEnd = useMoveRecord<DataType>(
    setValue,
    syncAfterChange,
    props.onChange,
    onDragSortEnd,
  );
  /**
   * 构建可编辑属性
   *
   * 使用 useRefFunction 替代 useMemo：props.editable 是对象，用户通常内联传入
   * `editable={{ ... }}`，每次父组件 render 都产生新引用导致 useMemo 永远失效。
   * useRefFunction 返回稳定引用的 getter，内部始终读取最新 props。
   */
  const getEditableProps = useRefFunction(() => {
    const baseProps = { ...props.editable };
    const hasOnValuesChange =
      Boolean(props?.onValuesChange) ||
      Boolean(props.editable?.onValuesChange) ||
      Boolean(props.controlled && props?.onChange);

    if (hasOnValuesChange) {
      baseProps.onValuesChange = handleValuesChange;
    }

    return baseProps;
  });

  const editableProps = getEditableProps();

  const virtualValidationFields = useVirtualValidation(
    props,
    value,
    getRowKey,
    formRef,
  );
  const actionContextValue = useMemo(
    () => ({ actionRef, dataSource: value }),
    [value],
  );
  const EditableTableComponent = (
    dragSortKey ? DragSortTable : ProTable
  ) as typeof ProTable;
  const dragSortProps: DragSortProps<DataType> = dragSortKey
    ? {
        dragSortKey,
        dragSortHandlerRender,
        onDragSortEnd: handleDragSortEnd,
      }
    : {};

  return (
    <>
      {virtualValidationFields}
      <EditableTableActionContext.Provider value={actionContextValue}>
        <EditableTableComponent<DataType, Params, ValueType>
          search={false}
          options={false}
          pagination={false}
          rowKey={rowKey}
          revalidateOnFocus={false}
          {...rest}
          {...buttonRenderProps}
          {...dragSortProps}
          tableLayout="fixed"
          actionRef={actionRef}
          onChange={onTableChange}
          editable={{
            ...editableProps,
            formProps: {
              formRef,
              ...editableProps.formProps,
            },
          }}
          dataSource={value}
          onDataSourceChange={(dataSource: readonly DataType[]) => {
            // setValue 仅更新内部数据状态，不触发任何 onChange 副作用。
            // 非受控模式的 onChange 由下方路径 B 触发，受控模式由 handleValuesChange 触发。

            setValue(dataSource);
            syncAfterChange(dataSource);

            // 在非受控模式下，通过 onDataSourceChange 触发 onChange
            // 这样可以确保数据已经正确更新
            if (!props.controlled && props.onChange) {
              props.onChange(dataSource);
            }
          }}
        />
      </EditableTableActionContext.Provider>
      {/* 只订阅 name 对应的表单分支；值变化时仅重绘轻量 observer，
          避免将整张 EditableTable 作为 Form.Item 的受控子节点重绘。 */}
      {props.name ? (
        <ProFormDependency name={[props.name!]}>
          {(changeValue) => {
            const namePath = [props.name].flat(1) as string[];
            const list = get(changeValue, namePath) as DataType[] | undefined;
            return (
              <EditableTableValueChangeEffect
                list={list}
                initialValue={value}
                onValuesChange={props.editable?.onValuesChange}
              />
            );
          }}
        </ProFormDependency>
      ) : null}
    </>
  );
}

/**
 * Keep Form.Item's aggregate field registration and layout without forwarding
 * its changing `value`/`onChange` control props into the whole table. Each
 * editable cell already owns its precise field path, so rerendering the table
 * for every keystroke is both redundant and very expensive for large lists.
 */
function FormItemControl<T extends object, U extends ParamsType, V>({
  tableProps,
  form,
}: {
  tableProps: EditableProTableProps<T, U, V>;
  form: ProFormInstance;
}) {
  return (
    <EditableTable
      tableLayout="fixed"
      scroll={{ x: 'max-content' }}
      {...tableProps}
      editable={{
        ...tableProps.editable,
        form,
      }}
    />
  );
}
const EditableTableFormItemControl = React.memo(
  FormItemControl,
  (prev, next) =>
    prev.tableProps === next.tableProps && prev.form === next.form,
) as typeof FormItemControl;

/**
 * 可以直接放到 Form 中的可编辑表格
 * A React component that is used to create a table.
 * @param props
 */
function FieldEditableTable<
  DataType extends object,
  Params extends ParamsType = ParamsType,
  ValueType = 'text',
>(props: EditableProTableProps<DataType, Params, ValueType>) {
  const form = ProForm.useFormInstance();

  if (!props.name)
    return (
      <EditableTable<DataType, Params, ValueType>
        tableLayout="fixed"
        scroll={{
          x: 'max-content',
        }}
        {...props}
      />
    );

  return (
    <Form.Item
      style={{
        maxWidth: '100%',
      }}
      shouldUpdate={(prev, next) => {
        const name = [props.name].flat(1) as string[];
        // 用 isDeepEqualReact 代替 JSON.stringify：
        // 1. 避免循环引用导致 JSON.stringify 抛出
        // 2. 大数据量时性能更优（短路退出）
        return !isDeepEqualReact(get(prev, name), get(next, name));
      }}
      {...props?.formItemProps}
      name={props.name}
    >
      <EditableTableFormItemControl
        tableProps={props}
        form={form as ProFormInstance}
      />
    </Form.Item>
  );
}

FieldEditableTable.RecordCreator = RecordCreator;

export default FieldEditableTable;
