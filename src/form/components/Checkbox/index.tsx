import { omit } from '@rc-component/util';
import type { CheckboxProps, CheckboxRef } from 'antd';
import { Checkbox } from 'antd';
import React, { useContext, useMemo } from 'react';
import { FieldCheckbox } from '../../../field/FieldLoaders';
import {
  mergeFormValueTypeMap,
  type ValueTypeRenderFallback,
} from '../../../field/ValueTypeToComponent';
import { ProConfigProvider, ProProvider } from '../../../provider';
import { runFunction } from '../../../utils';
import type { CheckboxGroupProps } from '../../../utils/antdTypes';
import type {
  ProFormFieldItemProps,
  ProFormFieldRemoteProps,
} from '../../typing';
import ProFormField from '../Field';
import { createProFormField } from '../FormItem/createProFormField';

const FALLBACK_VALUE_TYPE_MAP: Record<string, ValueTypeRenderFallback> = {
  checkbox: {
    render: (text, props) => (
      <FieldCheckbox
        {...props}
        text={text as React.ComponentProps<typeof FieldCheckbox>['text']}
      />
    ),
    formItemRender: (text, props) => (
      <FieldCheckbox
        {...props}
        text={text as React.ComponentProps<typeof FieldCheckbox>['text']}
      />
    ),
  },
};

export type ProFormCheckboxGroupProps = ProFormFieldItemProps<
  CheckboxGroupProps,
  HTMLInputElement
> & {
  layout?: 'horizontal' | 'vertical';
  options?: CheckboxGroupProps['options'];
} & ProFormFieldRemoteProps;

const CheckboxGroup: React.FC<ProFormCheckboxGroupProps> = React.forwardRef(
  ({ options, fieldProps, proFieldProps, valueEnum, ...rest }, ref) => {
    const proContext = useContext(ProProvider);
    const valueTypeMap = useMemo(
      () =>
        mergeFormValueTypeMap(proContext.valueTypeMap, FALLBACK_VALUE_TYPE_MAP),
      [proContext.valueTypeMap],
    );
    return (
      <ProConfigProvider valueTypeMap={valueTypeMap}>
        <ProFormField
          ref={ref}
          valueType="checkbox"
          valueEnum={runFunction(valueEnum, undefined)}
          fieldProps={{
            options,
            ...fieldProps,
          }}
          proFieldProps={proFieldProps}
          {...rest}
        />
      </ProConfigProvider>
    );
  },
);

export type ProFormCheckboxProps = ProFormFieldItemProps<CheckboxProps>;

/**
 * 多选框的
 *
 * @param
 */
const ProFormCheckboxComponents: React.FC<ProFormCheckboxProps> =
  React.forwardRef<CheckboxRef, ProFormCheckboxProps>(
    ({ fieldProps, children, readonly }, ref) => {
      const { ...restFieldProps } = fieldProps || {};
      return (
        <Checkbox
          ref={ref}
          // 单个 checkbox 不经过 ProField 的 mode 切换，readonly 时只能通过 disabled 阻止交互（#9107）
          disabled={readonly || restFieldProps.disabled}
          {...omit(restFieldProps, ['allowClear', 'disabled'])}
        >
          {children}
        </Checkbox>
      );
    },
  );

const ProFormCheckbox = createProFormField<ProFormCheckboxProps>?.(
  ProFormCheckboxComponents,
  {
    valuePropName: 'checked',
  },
);

const WrappedProFormCheckbox = Object.assign(ProFormCheckbox, {
  Group: CheckboxGroup,
});

export default WrappedProFormCheckbox;
