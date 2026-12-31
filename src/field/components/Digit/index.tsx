import type { InputNumberProps } from 'antd';
import React from 'react';
import { useFieldIntl as useIntl } from '../../internal/useFieldIntl';
import {
  isProFieldEditOrUpdateMode,
  isProFieldReadMode,
} from '../../internal/fieldMode';
import type { ProFieldFC } from '../../types';
import { FieldDigitEdit } from './FieldDigitEdit';
import { FieldDigitRead } from './FieldDigitRead';
import type { FieldDigitProps } from './types';

export type { FieldDigitProps };

/**
 * 数字组件
 */
const FieldDigit: ProFieldFC<
  FieldDigitProps,
  InputNumberProps<string | number> & {
    intlProps?: Intl.NumberFormatOptions;
  }
> = (
  { text, mode: type, render, placeholder, formItemRender, fieldProps },
  ref,
) => {
  const intl = useIntl();
  const placeholderValue =
    placeholder || intl.getMessage('tableForm.inputPlaceholder', '请输入');

  if (isProFieldReadMode(type)) {
    return FieldDigitRead(
      { text, mode: type, render, placeholder, formItemRender, fieldProps },
      ref,
    );
  }
  if (isProFieldEditOrUpdateMode(type)) {
    return FieldDigitEdit(
      {
        text,
        mode: type,
        render,
        placeholder,
        formItemRender,
        fieldProps,
        placeholderValue,
      },
      ref,
    );
  }
  return null;
};

export default React.forwardRef(FieldDigit);
