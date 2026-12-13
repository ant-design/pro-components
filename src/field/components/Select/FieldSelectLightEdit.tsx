import type { GetRef } from 'antd';
import { Select } from 'antd';
import React from 'react';
import type { IntlType } from '../../../provider';
import type { RequestOptionsType } from '../../../utils';
import type { ProFieldFC } from '../../types';
import type { FieldSelectFullProps } from './FieldSelectSearchEdit';
import LightSelect from './LightSelect';

export type FieldSelectLightEditProps = Parameters<
  ProFieldFC<FieldSelectFullProps>
>[0] & {
  intl: IntlType;
  loading: boolean;
  options: RequestOptionsType[];
  fetchData: (keyWord?: string) => void;
  resetData: () => void;
  inputRef: React.RefObject<GetRef<typeof Select>>;
  componentSize: import('antd').SelectProps['size'];
};

export function FieldSelectLightEdit(props: FieldSelectLightEditProps) {
  const {
    mode,
    formItemRender,
    fieldProps,
    id,
    label,
    variant,
    lightLabel,
    labelTrigger,
    intl,
    loading,
    options,
    fetchData,
    inputRef,
    componentSize,
    ...rest
  } = props;

  const dom = (
    <LightSelect
      id={id}
      loading={loading}
      ref={inputRef as unknown as React.RefObject<HTMLDivElement>}
      allowClear
      size={componentSize}
      options={options as import('antd').SelectProps['options']}
      label={label}
      labelVariant={variant}
      placeholder={intl.getMessage('tableForm.selectPlaceholder', '请选择')}
      lightLabel={lightLabel}
      labelTrigger={labelTrigger}
      fetchData={fetchData}
      {...(fieldProps as import('antd').SelectProps)}
    />
  );

  if (formItemRender) {
    return (
      formItemRender(
        rest.text,
        { ...fieldProps, mode, options, loading },
        dom,
      ) ?? null
    );
  }
  return dom;
}
