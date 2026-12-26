import { omit } from '@rc-component/util';
import type { RadioGroupProps, RadioProps } from 'antd';
import { Radio } from 'antd';
import React, { useContext, useMemo } from 'react';
import { FieldRadio } from '../../../field/FieldLoaders';
import {
  mergeFormValueTypeMap,
  type ValueTypeRenderFallback,
} from '../../../field/ValueTypeToComponent';
import { ProConfigProvider, ProProvider } from '../../../provider';
import { runFunction } from '../../../utils';
import type {
  ProFormFieldItemProps,
  ProFormFieldRemoteProps,
} from '../../typing';
import ProField from '../Field';
import { createProFormField } from '../FormItem/createProFormField';

const FALLBACK_VALUE_TYPE_MAP: Record<string, ValueTypeRenderFallback> = {
  radio: {
    render: (text, props) => (
      <FieldRadio
        {...props}
        text={text as React.ComponentProps<typeof FieldRadio>['text']}
      />
    ),
    formItemRender: (text, props) => (
      <FieldRadio
        {...props}
        text={text as React.ComponentProps<typeof FieldRadio>['text']}
      />
    ),
  },
  radioButton: {
    render: (text, props) => (
      <FieldRadio
        radioType="button"
        {...props}
        text={text as React.ComponentProps<typeof FieldRadio>['text']}
      />
    ),
    formItemRender: (text, props) => (
      <FieldRadio
        radioType={'button'}
        {...props}
        text={text as React.ComponentProps<typeof FieldRadio>['text']}
      />
    ),
  },
};

export type ProFormRadioGroupProps = ProFormFieldItemProps<
  RadioGroupProps,
  HTMLDivElement
> & {
  layout?: 'horizontal' | 'vertical';
  radioType?: 'button' | 'radio';
  options?: RadioGroupProps['options'];
} & ProFormFieldRemoteProps;

const RadioGroup: React.FC<ProFormRadioGroupProps> = React.forwardRef(
  (
    {
      fieldProps,
      options,
      radioType,
      layout,
      proFieldProps,
      valueEnum,
      ...rest
    },
    ref: React.ForwardedRef<unknown>,
  ) => {
    const proContext = useContext(ProProvider);
    const valueTypeMap = useMemo(
      () =>
        mergeFormValueTypeMap(proContext.valueTypeMap, FALLBACK_VALUE_TYPE_MAP),
      [proContext.valueTypeMap],
    );
    return (
      <ProConfigProvider valueTypeMap={valueTypeMap}>
        <ProField
          valueType={radioType === 'button' ? 'radioButton' : 'radio'}
          ref={ref}
          valueEnum={runFunction(valueEnum, undefined)}
          {...rest}
          fieldProps={{
            options,
            layout,
            ...fieldProps,
          }}
          proFieldProps={proFieldProps}
          fieldConfig={{
            customLightMode: true,
          }}
        />
      </ProConfigProvider>
    );
  },
);

/**
 * Radio
 *
 * @param
 */
const ProFormRadioComponents: React.FC<ProFormFieldItemProps<RadioProps>> =
  React.forwardRef(
    ({ fieldProps, children }, ref: React.ForwardedRef<unknown>) => {
      const { ...restFieldProps } = fieldProps || {};
      return (
        <Radio
          {...omit(restFieldProps, ['allowClear'])}
          ref={ref as React.Ref<React.ComponentRef<typeof Radio>>}
        >
          {children}
        </Radio>
      );
    },
  );

const ProFormRadio = (createProFormField<ProFormFieldItemProps<RadioProps>>)?.(
  ProFormRadioComponents,
  {
    valuePropName: 'checked',
    ignoreWidth: true,
  },
);

const WrappedProFormRadio = Object.assign(ProFormRadio, {
  Group: RadioGroup,
  Button: Radio.Button,
});

WrappedProFormRadio.displayName = 'ProFormComponent';

export default WrappedProFormRadio;
