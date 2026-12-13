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

export function formatTime(
  value: string | number | dayjs.Dayjs | null | undefined,
  parseFormat: string | string[],
  displayFormat: string,
) {
  if (value == null || value === '') return '';
  // A permissive first format can accept only part of a later format's input.
  const parsed =
    typeof value === 'string'
      ? dayjs(value, parseFormat, Array.isArray(parseFormat))
      : dayjs(value);
  return parsed.format(displayFormat);
}

export function FieldTimePickerRead(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, render, fieldProps, displayFormat, parseFormat } = props;
  const dom = (
    <span ref={ref as React.Ref<HTMLSpanElement>}>
      {formatTime(text, parseFormat, displayFormat) || '-'}
    </span>
  );
  if (render) {
    return render(text, { ...fieldProps, mode }, <span>{dom}</span>);
  }
  return dom;
}
