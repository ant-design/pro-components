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
      text: string[];
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
      showTime?: boolean;
      picker?: 'time' | 'date' | 'week' | 'month' | 'quarter' | 'year';
    } & ProFieldLightProps,
    import('antd/es/date-picker').RangePickerProps
  >
>[0] & {
  format: string;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  intl: IntlType;
};

export function FieldRangePickerLightEdit(
  props: Props,
  _ref: React.Ref<unknown>,
) {
  const {
    text,
    mode,
    label,
    format,
    picker,
    formItemRender,
    showTime,
    lightLabel,
    popoverOpen,
    variant: propsVariant,
    fieldProps,
    open,
    setOpen,
    intl,
  } = props;

  /** #8863:字符串值按 format 解析,避免非 ISO 格式(如 '23/3/2024')解析失败 */
  const dayValue = parseValueToDay(fieldProps?.value, format) as [
    dayjs.Dayjs,
    dayjs.Dayjs,
  ];
  const handleRangeChange = (value: unknown) => {
    (fieldProps?.onChange as ((value: unknown) => void) | undefined)?.(value);

    if (!value) {
      setOpen(false);
    }
  };

  const disabled = Array.isArray(fieldProps?.disabled)
    ? fieldProps.disabled.every(Boolean)
    : fieldProps?.disabled;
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
              <DatePicker.RangePicker
                picker={picker}
                showTime={showTime}
                format={format}
                {...fieldProps}
                placeholder={
                  fieldProps?.placeholder ?? [
                    intl.getMessage('tableForm.selectPlaceholder', '请选择'),
                    intl.getMessage('tableForm.selectPlaceholder', '请选择'),
                  ]
                }
                variant="borderless"
                value={dayValue}
                onOpenChange={(isOpen) => {
                  setOpen(isOpen);
                  fieldProps?.onOpenChange?.(isOpen);
                }}
                onChange={handleRangeChange}
                open={open}
              />,
            )
          : null
      }
      variant={propsVariant ?? fieldProps?.variant}
      allowClear={false}
      ref={lightLabel}
      downIcon={dayValue || open || popoverOpen ? false : undefined}
    />
  );

  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
