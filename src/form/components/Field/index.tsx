import type { FormItemProps } from 'antd';
import React, { useContext, useMemo } from 'react';
import { ProField } from '../../../field';
import type { FieldLevelRenderer } from '../../../field/ValueTypeToComponent';
import type { ProFieldValueTypeInput, ProSchema } from '../../../utils';
import { runFunction, useRefFunction } from '../../../utils';
import { EditOrReadOnlyContext } from '../../BaseForm/EditOrReadOnlyContext';
import type { ProFormFieldItemProps } from '../../typing';
import { createFieldShell } from '../FormItem/createProFormField';

export type ProFormFieldProps<
  T = Record<string, unknown>,
  FiledProps = Record<string, unknown>,
> = ProFormFieldItemProps<FiledProps> &
  Omit<
    ProSchema<
      T,
      {
        mode?: 'edit' | 'read' | 'update';
        onChange?(value: unknown, ...args: unknown[]): void;
        // 用来判断是不是被嵌套渲染的 dom
        isDefaultDom?: boolean;
        ref?: React.Ref<unknown>;
        text?: import('../../../utils').ProFieldTextType;
        getFieldProps?: () => Record<string, unknown>;
        getFormItemProps?: () => Record<string, unknown>;
        /**
         * dependencies value
         */
        dependenciesValues?: Record<string, unknown>;
        originDependencies?: FormItemProps['dependencies'];
      },
      'form',
      ProFieldValueTypeInput
    >,
    'fieldProps' | 'params' | 'render' | 'formItemRender'
  > & { render?: FieldLevelRenderer; formItemRender?: FieldLevelRenderer };

const BaseProFormField = React.forwardRef<
  unknown,
  ProFormFieldProps & {
    autoFocus?: boolean;
  }
>((props, forwardedRef) => {
  const {
    fieldProps,
    children,
    labelCol: _labelCol,
    label: _label,
    autoFocus,
    isDefaultDom: _isDefaultDom,
    render,
    proFieldProps,
    formItemRender,
    valueType,
    initialValue: _initialValue,
    onChange,
    valueEnum,
    params,
    name: _name,
    dependenciesValues,
    cacheForSwr = false,
    valuePropName = 'value',
    ...restProps
  } = props;

  const modeContext = useContext(EditOrReadOnlyContext);
  const fieldMode =
    proFieldProps?.mode ??
    (proFieldProps?.readonly === false ? 'edit' : modeContext.mode) ??
    'edit';

  const propsParams = useMemo(() => {
    // 使用dependencies时 dependenciesValues是有值的
    // 此时如果存在request，注入dependenciesValues
    return dependenciesValues && restProps.request
      ? {
          ...params,
          ...(dependenciesValues || {}),
        }
      : params;
  }, [dependenciesValues, params, restProps.request]);

  const memoUnChange = useRefFunction((...restParams: unknown[]) => {
    if (typeof fieldProps?.onChange === 'function') {
      fieldProps?.onChange?.(...restParams);
      return;
    }
  });

  const memoFieldProps = useMemo(
    () => ({
      autoFocus,
      ...fieldProps,
      onChange: memoUnChange,
    }),
    [autoFocus, fieldProps, memoUnChange],
  );

  const childrenRender = useMemo(() => {
    // 防止 formItem 的值被吃掉
    if (children) {
      if (React.isValidElement(children)) {
        // readonly 透传给经过 ProField 的字段即可；纯展示形态（children）里
        // 它会被铺到展示容器 DOM 上（Space/div），触发 React 非法属性告警，予以剔除
        const { readonly: _readonly, ...restWithoutReadonly } = restProps;
        return React.cloneElement(children, {
          ...restWithoutReadonly,
          onChange: (...restParams: [unknown, ...unknown[]]) => {
            if (typeof fieldProps?.onChange === 'function') {
              fieldProps?.onChange?.(...restParams);
              return;
            }
            onChange?.(...restParams);
          },
          ...(children?.props || {}),
        });
      }
      return <>{children}</>;
    }
    return;
  }, [children, fieldProps?.onChange, onChange, restProps]);

  if (childrenRender) {
    return childrenRender;
  }

  return (
    <ProField
      ref={forwardedRef}
      text={
        fieldProps?.[valuePropName] as import('../../../utils').ProFieldTextType
      }
      render={
        render as import('../../../field/types').ProFieldPropsType['render']
      }
      formItemRender={
        formItemRender as import('../../../field/types').ProFieldPropsType['formItemRender']
      }
      // #9002 保持 valueType 为 undefined 透传（缺省标记），不要在此处补 'text'：
      // ProFieldCore 依据「是否显式传入」决定 valueEnum → select 的智能推断
      valueType={valueType as ProFieldValueTypeInput}
      cacheForSwr={cacheForSwr}
      fieldProps={memoFieldProps}
      valueEnum={runFunction(valueEnum)}
      {...(proFieldProps as Omit<typeof proFieldProps, 'render'>)}
      {...restProps}
      mode={fieldMode}
      params={propsParams}
    />
  );
});
BaseProFormField.displayName = 'ProFormComponent';

// SchemaForm supplies resolved values, while table cells already have a
// synchronous subscription available. Standalone fields load it on demand.
export function createFieldWithDependency(
  branch?: Parameters<typeof createFieldShell>[2],
) {
  return createFieldShell<ProFormFieldProps>(
    BaseProFormField as React.ComponentType<ProFormFieldProps>,
    undefined,
    branch,
  ) as <FiledProps, DataType = Record<string, unknown>>(
    props: ProFormFieldProps<DataType, FiledProps>,
  ) => React.ReactElement;
}

const ProFormField = createFieldWithDependency();
export default ProFormField;
