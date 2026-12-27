import type { ImageProps, InputProps, InputRef } from 'antd';
import { Input } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import type { FieldImageProps } from './types';

type Props = Parameters<
  ProFieldFC<FieldImageProps, Omit<ImageProps, 'placeholder'> | InputProps>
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
      ref={ref as React.Ref<InputRef>}
      placeholder={placeholderValue as string}
      {...(fieldProps as object)}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode: type }, dom);
  }
  return dom;
}
