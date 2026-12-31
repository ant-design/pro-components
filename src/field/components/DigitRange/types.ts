import type { InputNumberProps } from 'antd';
export type Value = string | number | undefined | null;

export type ValuePair = Value[];

export type FieldDigitRangeProps = {
  text: ValuePair;
  fieldProps?: Omit<
    InputNumberProps,
    'value' | 'defaultValue' | 'onChange' | 'placeholder' | 'formatter'
  > & {
    value?: ValuePair;
    defaultValue?: ValuePair;
    onChange?: (next?: ValuePair) => void;
    id?: string;
    placeholder?: string[];
    intlProps?: Intl.NumberFormatOptions;
    formatter?: (value: Value) => string;
  };
  placeholder?: string | string[];
  separator?: string;
  separatorWidth?: number;
};
