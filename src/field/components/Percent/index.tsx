import type { InputNumberProps } from 'antd';
import React, { useMemo } from 'react';
import { parsePercent } from '../../internal/parsePercent';
import { useFieldIntl as useIntl } from '../../internal/useFieldIntl';
import {
  isProFieldEditOrUpdateMode,
  isProFieldReadMode,
} from '../../internal/fieldMode';
import type { ProFieldFC } from '../../types';
import { FieldPercentEdit } from './FieldPercentEdit';
import { FieldPercentRead } from './FieldPercentRead';
import type { PercentPropInt } from './types';

export type { PercentPropInt };

/**
 * 百分比组件
 */
const FieldPercent: ProFieldFC<
  PercentPropInt,
  InputNumberProps<string | number>
> = (props, ref) => {
  const {
    text,
    mode,
    render: _render,
    formItemRender: _formItemRender,
    fieldProps: _fieldProps,
    placeholder,
    showSymbol: propsShowSymbol,
  } = props;
  const intl = useIntl();
  const placeholderValue =
    placeholder || intl.getMessage('tableForm.inputPlaceholder', '请输入');
  const realValue = useMemo(() => parsePercent(text), [text]);
  const showSymbol = useMemo(() => {
    if (typeof propsShowSymbol === 'function') {
      return propsShowSymbol?.(text as string | number);
    }
    return propsShowSymbol;
  }, [propsShowSymbol, text]);

  if (isProFieldReadMode(mode)) {
    return FieldPercentRead(
      {
        ...props,
        realValue,
        showSymbol,
      },
      ref,
    );
  }
  if (isProFieldEditOrUpdateMode(mode)) {
    return FieldPercentEdit(
      {
        ...props,
        placeholderValue,
      },
      ref,
    );
  }
  return null;
};

export default React.forwardRef(FieldPercent);
