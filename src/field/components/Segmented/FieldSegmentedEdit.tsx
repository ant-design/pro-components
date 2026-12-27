import { omit } from '@rc-component/util';
import type { SegmentedProps } from 'antd';
import { Segmented } from 'antd';
import React from 'react';
import type { ProFieldFC } from '../../types';
import type { FieldSelectProps } from '../Select';

type Props = Parameters<
  ProFieldFC<
    {
      text: string;
      emptyText?: React.ReactNode;
    } & FieldSelectProps,
    Partial<SegmentedProps>
  >
>[0] & {
  options: unknown[];
  loading: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
};

export function FieldSegmentedEdit(props: Props) {
  const { text, mode, formItemRender, fieldProps, options, loading, inputRef } =
    props;
  const dom = (
    <Segmented
      ref={inputRef as React.Ref<HTMLDivElement>}
      {...(omit(fieldProps || {}, ['allowClear']) as object)}
      options={options}
    />
  );

  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode, options, loading }, dom);
  }
  return dom;
}
