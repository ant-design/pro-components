import type { FormInstance } from 'antd';
import { runFunction } from '../runFunction';

type ResolvedFieldProps = Record<string, unknown> & {
  onChange?: (...args: unknown[]) => void;
  colSize?: number;
  messageVariables?: Record<string, string>;
  getValueProps?: (value: unknown) => Record<string, unknown>;
  rules?: import('antd').FormItemProps['rules'];
};

/**
 * 因为 fieldProps 支持了 function 所以新增了这个方法
 *
 * @param fieldProps
 * @param form
 */
export const getFieldPropsOrFormItemProps = (
  fieldProps: unknown,
  form?: FormInstance | null,
  extraProps?: unknown,
): ResolvedFieldProps => {
  if (form === undefined) {
    return fieldProps as Record<string, unknown>;
  }
  return runFunction(fieldProps, form, extraProps) as ResolvedFieldProps;
};
