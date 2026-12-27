import type { InputNumberProps, ProgressProps } from 'antd';
import { InputNumber } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: number | string;
      placeholder?: string;
    },
    ProgressProps | InputNumberProps<number>
  >
>[0] & {
  placeholderValue: string;
};

export function FieldProgressEdit(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, formItemRender, fieldProps, placeholderValue } = props;
  const dom = (
    <InputNumber
      ref={ref as React.Ref<React.ComponentRef<typeof InputNumber>>}
      placeholder={placeholderValue}
      {...(fieldProps as object)}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
