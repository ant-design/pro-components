import { Input } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import type { FieldImageProps } from './types';

type Props = Parameters<
  ProFieldFC<
    FieldImageProps,
    Omit<import('antd').ImageProps, 'placeholder'> | import('antd').InputProps
  >
>[0] & {
  placeholderValue: string;
};

export function FieldImageEdit(props: Props, ref: React.Ref<unknown>) {
  const {
    text,
    mode: type,
    formItemRender,
    fieldProps,
    placeholderValue,
  } = props;
  const dom = (
    <Input
      ref={ref as React.Ref<import('antd').InputRef>}
      placeholder={placeholderValue as string}
      {...(fieldProps as object)}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode: type }, dom);
  }
  return dom;
}
