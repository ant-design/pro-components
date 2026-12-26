import type { DatePickerProps } from 'antd';
import React from 'react';
import type { ProFormFieldItemProps } from '../../typing';
import { BaseDatePicker } from './BaseDatePicker';

const valueType = 'dateYear' as const;
/**
 * 周选择组件
 *
 * @param
 */
const ProFormDatePickerYear: React.FC<ProFormFieldItemProps<DatePickerProps>> =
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

export default ProFormDatePickerYear;
