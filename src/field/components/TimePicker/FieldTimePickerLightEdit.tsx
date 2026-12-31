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
      text: string | number | null;
      format?: string;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
    } & ProFieldLightProps,
    import('antd').TimePickerProps
  >
>[0] & {
  parseFormat: string | string[];
  format: string;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  intl: IntlType;
};

export function FieldTimePickerLightEdit(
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
    lightLabel,
    popoverOpen,
    variant,
    parseFormat,
    open,
    setOpen,
    intl,
  } = props;
  const { disabled, value } = fieldProps ?? {};
  const dayValue = parseValueToDay(value, parseFormat) as dayjs.Dayjs;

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
      value={
        dayValue || open || popoverOpen
          ? wrapEmbeddedLightControl(
              <TimePicker
                format={format}
                ref={
                  ref as React.Ref<
                    React.ComponentRef<typeof import('antd').TimePicker>
                  >
                }
                {...fieldProps}
                variant="borderless"
                placeholder={
                  fieldProps?.placeholder ??
                  intl.getMessage('tableForm.selectPlaceholder', '请选择')
                }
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
