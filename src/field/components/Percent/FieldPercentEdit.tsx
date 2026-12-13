import { InputNumber } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import type { PercentPropInt } from './types';

type Props = Parameters<
  ProFieldFC<PercentPropInt, import('antd').InputNumberProps<string | number>>
>[0] & {
  placeholderValue: string;
};

export function FieldPercentEdit(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, formItemRender, fieldProps, prefix, placeholderValue } =
    props;
  const dom = (
    <InputNumber
      ref={
        ref as React.Ref<React.ComponentRef<typeof import('antd').InputNumber>>
      }
      formatter={(value) => {
        if (value && prefix) {
          return `${prefix} ${value}`.replace(/\B(?=(\d{3})+(?!\d)$)/g, ',');
        }
        return String(value ?? '');
      }}
      parser={(value) => (value ? value.replace(/.*\s|,/g, '') : '')}
      placeholder={placeholderValue}
      {...fieldProps}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
