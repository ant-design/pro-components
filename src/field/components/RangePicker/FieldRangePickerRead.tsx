import React from 'react';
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
  parsedStartText: string;
  parsedEndText: string;
};

export function FieldRangePickerRead(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, render, fieldProps, parsedStartText, parsedEndText } =
    props;
  const start = parsedStartText;
  const end = parsedEndText;
  const content = !start && !end ? '-' : `${start || '-'} ~ ${end || '-'}`;
  const dom = <div ref={ref as React.Ref<HTMLDivElement>}>{content}</div>;
  if (render) {
    return render(text, { ...fieldProps, mode }, <span>{dom}</span>);
  }
  return dom;
}
