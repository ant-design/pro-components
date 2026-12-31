import type { TimePickerProps, TimeRangePickerProps } from 'antd';
import React, { useState } from 'react';
import { useFieldIntl as useIntl } from '../../internal/useFieldIntl';
import {
  isProFieldEditOrUpdateMode,
  isProFieldReadMode,
} from '../../internal/fieldMode';
import type { ProFieldFC, ProFieldLightProps } from '../../types';
import { FieldTimePickerEdit } from './FieldTimePickerEdit';
import { FieldTimePickerLightEdit } from './FieldTimePickerLightEdit';
import { FieldTimePickerRead, formatTime } from './FieldTimePickerRead';
import { FieldTimeRangePickerEdit } from './FieldTimeRangePickerEdit';
import { FieldTimeRangePickerLightEdit } from './FieldTimeRangePickerLightEdit';
import { FieldTimeRangePickerRead } from './FieldTimeRangePickerRead';

// Ant Design accepts multiple input formats but only one output format.
function timeFormats(input: TimePickerProps['format'], fallback: string) {
  const formats = (Array.isArray(input) ? input : [input]).filter(
    (item): item is string => typeof item === 'string' && item.length > 0,
  );
  const displayFormat = formats[0] ?? fallback;
  return {
    displayFormat,
    parseFormat: formats.length > 1 ? formats : displayFormat,
  };
}

/**
 * 时间选择组件
 */
const FieldTimePicker: ProFieldFC<
  {
    text: string | number | null;
    format?: string;
    variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
  } & ProFieldLightProps,
  TimePickerProps
> = (
  {
    text,
    mode,
    light,
    label,
    format = 'HH:mm:ss',
    render,
    formItemRender,
    fieldProps,
    lightLabel,
    popoverOpen,
    variant,
  },
  ref,
) => {
  const [open, setOpen] = useState<boolean>(false);
  const intl = useIntl();
  const { displayFormat, parseFormat } = timeFormats(
    fieldProps?.format,
    format,
  );

  if (isProFieldReadMode(mode)) {
    return FieldTimePickerRead(
      {
        text,
        mode,
        light,
        label,
        format,
        render,
        formItemRender,
        fieldProps,
        lightLabel,
        variant,
        displayFormat,
        parseFormat,
      },
      ref,
    );
  }
  if (isProFieldEditOrUpdateMode(mode)) {
    const editProps = {
      text,
      mode,
      label,
      format,
      render,
      formItemRender,
      fieldProps,
      variant,
      parseFormat,
    };
    if (light) {
      return FieldTimePickerLightEdit(
        {
          ...editProps,
          lightLabel,
          popoverOpen,
          open,
          setOpen,
          intl,
        },
        ref,
      );
    }
    return FieldTimePickerEdit(editProps, ref);
  }
  return null;
};

/**
 * 时间区间选择
 */
const FieldTimeRangePickerComponents: ProFieldFC<
  {
    text: string[] | number[];
    format?: string;
    variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
  } & ProFieldLightProps,
  TimeRangePickerProps
> = (
  {
    text,
    light,
    label,
    mode,
    lightLabel,
    popoverOpen,
    format = 'HH:mm:ss',
    render,
    formItemRender,
    fieldProps,
    variant,
  },
  ref,
) => {
  const intl = useIntl();
  const [open, setOpen] = useState<boolean>(false);
  const { displayFormat, parseFormat } = timeFormats(
    fieldProps?.format,
    format,
  );
  if (isProFieldReadMode(mode)) {
    const [startText, endText] = Array.isArray(text) ? text : [];
    const parsedStartText = formatTime(startText, parseFormat, displayFormat);
    const parsedEndText = formatTime(endText, parseFormat, displayFormat);
    return FieldTimeRangePickerRead(
      {
        text,
        light,
        label,
        mode,
        lightLabel,
        format,
        render,
        formItemRender,
        fieldProps,
        variant,
        parsedStartText,
        parsedEndText,
      },
      ref,
    );
  }
  if (isProFieldEditOrUpdateMode(mode)) {
    const editProps = {
      text,
      label,
      mode,
      format,
      render,
      formItemRender,
      fieldProps,
      variant,
      parseFormat,
    };
    if (light) {
      return FieldTimeRangePickerLightEdit(
        {
          ...editProps,
          lightLabel,
          popoverOpen,
          open,
          setOpen,
          intl,
        },
        ref,
      );
    }
    return FieldTimeRangePickerEdit(editProps, ref);
  }
  return null;
};

const FieldTimeRangePicker = React.forwardRef(FieldTimeRangePickerComponents);

export { FieldTimeRangePicker };

export default React.forwardRef(FieldTimePicker);
