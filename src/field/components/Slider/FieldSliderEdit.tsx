import { Slider } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';

export function FieldSliderEdit(
  props: Parameters<
    ProFieldFC<
      { text: string },
      | import('antd/es/slider').SliderSingleProps
      | import('antd/es/slider').SliderRangeProps
    >
  >[0],
  ref: React.Ref<unknown>,
) {
  const { text, mode, formItemRender, fieldProps } = props;
  const dom = (
    <Slider
      ref={ref as React.Ref<React.ComponentRef<typeof import('antd').Slider>>}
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
