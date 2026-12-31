import type { SliderRangeProps, SliderSingleProps } from 'antd';
import { Slider } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';

export function FieldSliderEdit(
  props: Parameters<
    ProFieldFC<{ text: string }, SliderSingleProps | SliderRangeProps>
  >[0],
  ref: React.Ref<unknown>,
) {
  const { text, mode, formItemRender, fieldProps } = props;
  const dom = (
    <Slider
      ref={ref as React.Ref<React.ComponentRef<typeof Slider>>}
      {...fieldProps}
      style={{
        minWidth: 120,
        ...fieldProps?.style,
      }}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
