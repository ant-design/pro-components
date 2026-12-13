import { TimePicker } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import { parseValueToDay } from '../../../utils/parseValueToMoment';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: string[] | number[];
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
    },
    import('antd').TimeRangePickerProps
  >
>[0] & {
  parseFormat: string | string[];
  format: string;
};

export function FieldTimeRangePickerEdit(
  props: Props,
  ref: React.Ref<unknown>,
) {
  const {
    text,
    mode,
    format,
    formItemRender,
    fieldProps,
    variant,
    parseFormat,
  } = props;

  const dayValue = parseValueToDay(fieldProps?.value, parseFormat) as [
    dayjs.Dayjs,
    dayjs.Dayjs,
  ];

  const dom = (
    <TimePicker.RangePicker
      ref={
        ref as React.Ref<
          React.ComponentRef<typeof import('antd').TimePicker.RangePicker>
        >
      }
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
