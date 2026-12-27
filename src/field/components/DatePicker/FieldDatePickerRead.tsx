import type { DatePickerProps } from 'antd';
import type { ProFieldFC, ProFieldLightProps } from '../../types';
import { formatDate } from './datePickerUtils';

type Props = Parameters<
  ProFieldFC<
    {
      text: string | number;
      format?: string;
      showTime?: boolean;
      variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
      picker?: 'time' | 'date' | 'week' | 'month' | 'quarter' | 'year';
    } & ProFieldLightProps,
    Omit<DatePickerProps, 'value'> & {
      value?: DatePickerProps['value'] | string;
    }
  >
>[0] & {
  format: string;
};

export function FieldDatePickerRead(props: Props) {
  const { text, mode, render, fieldProps, format, picker } = props;
  const mergedPicker =
    (fieldProps?.picker as Props['picker'] | undefined) ?? picker;
  const dom = formatDate(text, fieldProps?.format || format, mergedPicker);
  if (render) {
    return render(text, { ...fieldProps, mode }, <>{dom}</>);
  }
  return <>{dom}</>;
}
