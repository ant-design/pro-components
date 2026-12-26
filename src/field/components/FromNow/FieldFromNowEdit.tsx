import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import type { IntlType } from '../../../provider';
import { parseValueToDay } from '../../../utils/parseValueToMoment';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: string;
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
    },
    import('antd').DatePickerProps
  >
>[0] & {
  intl: IntlType;
};

export function FieldFromNowEdit(props: Props, ref: React.Ref<unknown>) {
  const {
    text,
    mode,
    variant,
    formItemRender,
    format: _format,
    fieldProps,
    intl,
  } = props;
  const placeholder = intl.getMessage('tableForm.selectPlaceholder', '请选择');
  const momentValue = parseValueToDay(fieldProps?.value) as dayjs.Dayjs;
  const dom = (
    <DatePicker
      ref={
        ref as React.Ref<React.ComponentRef<typeof import('antd').DatePicker>>
      }
      placeholder={placeholder}
      showTime
      variant={variant ?? fieldProps?.variant ?? 'outlined'}
      {...fieldProps}
      value={momentValue}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
