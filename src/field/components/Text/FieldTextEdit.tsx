import type { InputProps, InputRef } from 'antd';
import { ConfigProvider, Input } from 'antd';
import React from 'react';
import type { IntlType } from '../../../provider';
import type { ProFieldFC } from '../../types';

type FieldTextEditProps = Parameters<
  ProFieldFC<{ text: string; emptyText?: React.ReactNode }, InputProps>
>[0] & {
  inputRef: React.RefObject<InputRef>;
  intl: IntlType;
};

export function FieldTextEdit(props: FieldTextEditProps) {
  const { text, mode, formItemRender, fieldProps, inputRef, intl } = props;
  const placeholder = intl.getMessage('tableForm.inputPlaceholder', '请输入');
  const { input } = React.useContext(ConfigProvider.ConfigContext);
  const dom = (
    <Input
      ref={inputRef}
      placeholder={placeholder}
      allowClear={input?.allowClear ?? true}
      {...fieldProps}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
