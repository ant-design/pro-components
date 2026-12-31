import type { InputNumberProps, ProgressProps } from 'antd';
import React, { useMemo } from 'react';
import { parsePercent } from '../../internal/parsePercent';
import { useFieldIntl as useIntl } from '../../internal/useFieldIntl';
import {
  isProFieldEditOrUpdateMode,
  isProFieldReadMode,
} from '../../internal/fieldMode';
import type { ProFieldFC } from '../../types';
import { FieldProgressEdit } from './FieldProgressEdit';
import { FieldProgressRead } from './FieldProgressRead';
import { getProgressStatus } from './utils';

export { getProgressStatus };

/**
 * 进度条组件
 */
const FieldProgress: ProFieldFC<
  {
    text: number | string;
    placeholder?: string;
  },
  ProgressProps | InputNumberProps<number>
> = (props, ref) => {
  const intl = useIntl();
  const { text, mode, placeholder } = props;
  const placeholderValue =
    placeholder || intl.getMessage('tableForm.inputPlaceholder', '请输入');
  const realValue = useMemo(() => parsePercent(text), [text]);
  if (isProFieldReadMode(mode)) {
    return FieldProgressRead({ ...props, realValue }, ref);
  }

  if (isProFieldEditOrUpdateMode(mode)) {
    return FieldProgressEdit({ ...props, placeholderValue }, ref);
  }
  return null;
};

export default React.forwardRef(FieldProgress);
