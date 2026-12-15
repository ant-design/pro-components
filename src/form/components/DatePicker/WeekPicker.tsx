import React from 'react';
import type { WeekPickerProps } from '../../../utils/antdTypes';
import type { ProFormFieldItemProps } from '../../typing';
import { BaseDatePicker } from './BaseDatePicker';

const valueType = 'dateWeek' as const;
/**
 * 周选择组件
 *
 * @param
 */
const ProFormDatePickerWeek: React.FC<ProFormFieldItemProps<WeekPickerProps>> =
  React.forwardRef(
    (
      { proFieldProps, fieldProps, ...rest },
      ref: React.ForwardedRef<unknown>,
    ) => {
      return (
        <BaseDatePicker
          valueType={valueType}
          ref={ref}
          fieldProps={{
            ...fieldProps,
          }}
          proFieldProps={proFieldProps}
          fieldConfig={{
            valueType,
            customLightMode: true,
          }}
          {...rest}
        />
      );
    },
  );

export default ProFormDatePickerWeek;
