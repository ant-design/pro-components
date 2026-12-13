import { InputNumber } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: number | string;
      placeholder?: string;
    },
    import('antd').ProgressProps & { onChange?: (value: unknown) => void }
  >
>[0] & {
  placeholderValue: string;
};

export function FieldProgressEdit(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, formItemRender, fieldProps, placeholderValue } = props;
  const dom = (
    <InputNumber
      ref={
        ref as React.Ref<React.ComponentRef<typeof import('antd').InputNumber>>
      }
      placeholder={placeholderValue}
      {...(fieldProps as object)}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
