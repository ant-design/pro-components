import { Input } from 'antd';
import React from 'react';
import type { IntlType } from '../../../provider';
import type { TextAreaProps } from '../../../utils/antdTypes';
import type { ProFieldFC } from '../../types';

type Props = Parameters<
  ProFieldFC<{ text: string }, TextAreaProps>
>[0] & {
  intl: IntlType;
};

export function FieldTextAreaEdit(props: Props, ref: React.Ref<unknown>) {
  const { text, mode, formItemRender, fieldProps, intl } = props;
  const dom = (
    <Input.TextArea
      ref={
        ref as React.Ref<
          React.ComponentRef<typeof import('antd').Input.TextArea>
        >
      }
      rows={3}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.stopPropagation();
        }
      }}
      placeholder={intl.getMessage('tableForm.inputPlaceholder', '请输入')}
      {...fieldProps}
    />
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode }, dom);
  }
  return dom;
}
