import type { RateProps } from 'antd';
import { Rate } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';

export function FieldRateEdit(
  props: Parameters<ProFieldFC<{ text: string }, RateProps>>[0],
  ref: React.Ref<unknown>,
) {
  const { text, mode, formItemRender, fieldProps } = props;
  const dom = (
    <Rate
      allowHalf
      ref={ref as React.Ref<React.ComponentRef<typeof Rate>>}
      {...fieldProps}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
