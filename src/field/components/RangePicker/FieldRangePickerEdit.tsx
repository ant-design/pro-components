import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import type { IntlType } from '../../../provider';
import { parseValueToDay } from '../../../utils/parseValueToMoment';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: string[];
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
      showTime?: boolean;
      picker?: 'time' | 'date' | 'week' | 'month' | 'quarter' | 'year';
    },
    import('antd/es/date-picker').RangePickerProps
  >
>[0] & {
  format: string;
  intl: IntlType;
};

export function FieldRangePickerEdit(props: Props, ref: React.Ref<unknown>) {
  const {
    text,
    mode,
    format,
    picker,
    formItemRender,
    showTime,
    fieldProps,
    intl,
    variant: propsVariant,
  } = props;

  /** #8863:字符串值按 format 解析,避免非 ISO 格式(如 '23/3/2024')解析失败 */
  const dayValue = parseValueToDay(fieldProps?.value, format) as [
    dayjs.Dayjs,
    dayjs.Dayjs,
  ];

  const dom = (
    <DatePicker.RangePicker
      ref={
        ref as React.Ref<
          React.ComponentRef<typeof import('antd').DatePicker.RangePicker>
        >
      }
      picker={picker}
      format={format}
      showTime={showTime}
      placeholder={[
        intl.getMessage('tableForm.selectPlaceholder', '请选择'),
        intl.getMessage('tableForm.selectPlaceholder', '请选择'),
      ]}
      {...fieldProps}
      variant={propsVariant ?? fieldProps?.variant}
      value={dayValue}
    />
  );

  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
