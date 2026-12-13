import dayjs from 'dayjs';
import React from 'react';
import type { ProFieldFC, ProFieldLightProps } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: string | number | null;
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
    } & ProFieldLightProps,
    import('antd').TimePickerProps
  >
>[0] & {
  displayFormat: string;
  parseFormat: string | string[];
};

export function FieldTimePickerRead(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, render, fieldProps, displayFormat, parseFormat } = props;
  const isNumberOrMoment = dayjs.isDayjs(text) || typeof text === 'number';
  const dom = (
    <span ref={ref as React.Ref<HTMLSpanElement>}>
      {text
        ? dayjs(text, isNumberOrMoment ? undefined : parseFormat).format(
            displayFormat,
          )
        : '-'}
    </span>
  );
  if (render) {
    return render(text, { ...fieldProps, mode }, <span>{dom}</span>);
  }
  return dom;
}
