import { TimePicker } from 'antd';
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
      text: string[] | number[];
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
    } & ProFieldLightProps,
    import('antd').TimeRangePickerProps
  >
>[0] & {
  parseFormat: string | string[];
  format: string;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  intl: IntlType;
};

export function FieldTimeRangePickerLightEdit(
  props: Props,
  ref: React.Ref<unknown>,
) {
  const {
    text,
    mode,
    label,
    format,
    formItemRender,
    fieldProps,
    variant,
    lightLabel,
    popoverOpen,
    parseFormat,
    open,
    setOpen,
    intl,
  } = props;

  const dayValue = parseValueToDay(fieldProps?.value, parseFormat) as [
    dayjs.Dayjs,
    dayjs.Dayjs,
  ];

  const {
    disabled: disabledProp,
    placeholder = [
      intl.getMessage('tableForm.selectPlaceholder', '请选择'),
      intl.getMessage('tableForm.selectPlaceholder', '请选择'),
    ],
  } = fieldProps ?? {};

  const disabled = Array.isArray(disabledProp)
    ? disabledProp.every(Boolean)
    : disabledProp;
  const handleLabelClick = (e?: React.MouseEvent<HTMLSpanElement>) => {
    if (disabled || open || isEmbeddedLightControlClick(e)) return;
    fieldProps?.onOpenChange?.(true);
    setOpen(true);
  };

  const dom = (
    <FieldLabel
      onClick={handleLabelClick}
      style={
        dayValue || open || popoverOpen
          ? {
              paddingInlineEnd: 0,
            }
          : undefined
      }
      label={label}
      disabled={disabled}
      variant={variant ?? fieldProps?.variant}
      placeholder={placeholder}
      value={
        dayValue || open || popoverOpen
          ? wrapEmbeddedLightControl(
              <TimePicker.RangePicker
                format={format}
                ref={
                  ref as React.Ref<
                    React.ComponentRef<
                      typeof import('antd').TimePicker.RangePicker
                    >
                  >
                }
                {...fieldProps}
                variant="borderless"
                placeholder={placeholder}
                value={dayValue}
                onOpenChange={(isOpen) => {
                  setOpen(isOpen);
                  fieldProps?.onOpenChange?.(isOpen);
                }}
                open={open}
              />,
            )
          : null
      }
      downIcon={dayValue || open || popoverOpen ? false : undefined}
      allowClear={false}
      ref={lightLabel}
    />
  );

  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
