import type { TimePickerProps } from 'antd';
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
    TimePickerProps
  >
>[0] & {
  displayFormat: string;
  parseFormat: string | string[];
};

// Retry only the widths of time tokens. Keep separators and literals exact,
// so e.g. HH:mm cannot consume a compact HHmm input.
function unpaddedFormats(formats: string[]) {
  const candidates = new Set(formats);
  const originalCount = candidates.size;
  for (const token of ['HH', 'hh', 'mm', 'ss']) {
    for (const format of [...candidates]) {
      candidates.add(
        format.replace(/\[[^\]]*\]|HH|hh|mm|ss/g, (part) =>
          part === token ? token[0] : part,
        ),
      );
    }
  }
  return [...candidates].slice(originalCount);
}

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
  if (
    !parsed.isValid() &&
    typeof value === 'string' &&
    Array.isArray(parseFormat)
  ) {
    for (const candidate of unpaddedFormats(parseFormat)) {
      const retry = dayjs(value, candidate, true);
      if (retry.isValid()) return retry.format(displayFormat);
    }
  }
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
