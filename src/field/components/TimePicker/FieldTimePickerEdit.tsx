import type { TimePickerProps } from 'antd';
import { TimePicker } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import { parseValueToDay } from '../../../utils/parseValueToMoment';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: string | number | null;
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
    },
    TimePickerProps
  >
>[0] & {
  parseFormat: string | string[];
  format: string;
};

export function FieldTimePickerEdit(props: Props, ref: React.Ref<unknown>) {
  const {
    text,
    mode,
    format,
    formItemRender,
    fieldProps,
    parseFormat,
    variant,
  } = props;
  const { value } = fieldProps ?? {};
  const dayValue = parseValueToDay(value, parseFormat) as dayjs.Dayjs;

  const dom = (
    <TimePicker
      ref={ref as React.Ref<React.ComponentRef<typeof TimePicker>>}
      format={format}
      {...fieldProps}
      variant={variant ?? fieldProps?.variant}
      value={dayValue}
    />
  );

  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
