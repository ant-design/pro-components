import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import React from 'react';
import type { IntlType } from '../../../provider';
import { FieldLabel } from '../../../utils/components/FieldLabel';
import { parseValueToDay } from '../../../utils/parseValueToMoment';
import {
  isEmbeddedLightControlClick,
  wrapEmbeddedLightControl,
} from '../../internal/lightControlClick';
import type { ProFieldFC, ProFieldLightProps } from '../../types';

type Props = Parameters<
  ProFieldFC<
    {
      text: string | number;
      format?: string;
      showTime?: boolean;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
      picker?: 'time' | 'date' | 'week' | 'month' | 'quarter' | 'year';
    } & ProFieldLightProps,
    Omit<import('antd').DatePickerProps, 'value'> & {
      value?: import('antd').DatePickerProps['value'] | string;
    }
  >
>[0] & {
  format: string;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  intl: IntlType;
};

export function FieldDatePickerLightEdit(
  props: Props,
  ref: React.Ref<unknown>,
) {
  const {
    text,
    mode,
    format,
    label,
    formItemRender,
    showTime,
    fieldProps,
    picker,
    lightLabel,
    popoverOpen,
    variant,
    open,
    setOpen,
  } = props;

  const { disabled, value } = fieldProps ?? {};

  /** #8863:字符串值按 format 解析,避免非 ISO 格式(如 '23/3/2024')解析失败 */
  const dayValue = parseValueToDay(value, format) as dayjs.Dayjs;

  const handleLabelClick = (e?: React.MouseEvent<HTMLSpanElement>) => {
    if (disabled || open || isEmbeddedLightControlClick(e)) return;
    fieldProps?.onOpenChange?.(true);
    setOpen(true);
  };

  const dom = (
    <FieldLabel
      label={label}
      onClick={handleLabelClick}
      style={
        dayValue || open || popoverOpen
          ? {
              paddingInlineEnd: 0,
            }
          : undefined
      }
      disabled={disabled}
      value={
        dayValue || open || popoverOpen
          ? wrapEmbeddedLightControl(
              <DatePicker
                picker={picker}
                showTime={showTime}
                format={format}
                ref={
                  ref as React.Ref<
                    React.ComponentRef<typeof import('antd').DatePicker>
                  >
                }
                {...fieldProps}
                variant="borderless"
                value={dayValue}
                onOpenChange={(isOpen) => {
                  setOpen(isOpen);
                  fieldProps?.onOpenChange?.(isOpen);
                }}
                open={open}
              />,
            )
          : undefined
      }
      allowClear={false}
      downIcon={dayValue || open || popoverOpen ? false : undefined}
      variant={variant ?? fieldProps?.variant}
      ref={lightLabel}
    />
  );

  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
