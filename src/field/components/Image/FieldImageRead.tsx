import { Image } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import type { FieldImageProps } from './types';

export function FieldImageRead(
  props: Parameters<
    ProFieldFC<
      FieldImageProps,
      Omit<import('antd').ImageProps, 'placeholder'> | import('antd').InputProps
    >
  >[0],
  ref: React.Ref<unknown>,
) {
  const { text, mode: type, render, fieldProps, width } = props;
  const dom = (
    <Image
      {...{ ref }}
      width={width || 32}
      src={text}
      {...(fieldProps as import('antd').ImageProps)}
    />
  );
  if (render) {
    return render(text, { ...fieldProps, mode: type }, dom);
  }
  return dom;
}
