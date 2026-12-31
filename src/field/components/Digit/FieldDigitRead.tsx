import type { InputNumberProps } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import type { FieldDigitProps } from './types';

export function FieldDigitRead(
  props: Parameters<
    ProFieldFC<
      FieldDigitProps,
      InputNumberProps<string | number> & {
        intlProps?: Intl.NumberFormatOptions;
      }
    >
  >[0],
  ref: React.Ref<unknown>,
) {
  const { text, mode: type, render, fieldProps } = props;
  let fractionDigits = {} as Record<string, unknown>;
  if (fieldProps?.precision) {
    fractionDigits = {
      minimumFractionDigits: Number(fieldProps.precision),
      maximumFractionDigits: Number(fieldProps.precision),
    };
  }
  const digit = new Intl.NumberFormat(undefined, {
    ...fractionDigits,
    ...(fieldProps?.intlProps || {}),
  }).format(Number(text) as number);

  const dom = (
    <span ref={ref as React.Ref<HTMLSpanElement>}>
      {fieldProps?.prefix}
      {!fieldProps?.stringMode
        ? fieldProps?.formatter?.(digit, {
            userTyping: false,
            input: String(digit),
          }) || digit
        : text}
      {fieldProps?.suffix}
    </span>
  );

  if (render) {
    return render(text, { ...fieldProps, mode: type }, dom);
  }
  return dom;
}
