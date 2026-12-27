import type { RateProps } from 'antd';
import { Rate } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';

export function FieldRateRead(
  props: Parameters<ProFieldFC<{ text: string }, RateProps>>[0],
  ref: React.Ref<unknown>,
) {
  const { text, mode, render, fieldProps } = props;
  const dom = (
    <Rate
      allowHalf
      disabled
      ref={ref as React.Ref<React.ComponentRef<typeof Rate>>}
      {...fieldProps}
      value={Number(text)}
    />
  );
  if (render) {
    return render(text, { ...fieldProps, mode }, <>{dom}</>);
  }
  return dom;
}
