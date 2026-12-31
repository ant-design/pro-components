import type { CascaderProps, GetRef } from 'antd';
import { Cascader } from 'antd';
import { clsx } from 'clsx';
import React from 'react';
import type { IntlType } from '../../../provider';
import { FieldLabel } from '../../../utils/components/FieldLabel';
import {
  isEmbeddedLightControlClick,
  wrapEmbeddedLightControl,
} from '../../internal/lightControlClick';
import type { ProFieldFC } from '../../types';
import type { GroupProps } from './types';

type Props = Omit<
  Parameters<ProFieldFC<GroupProps, import('antd').CascaderProps>>[0],
  'options'
> & {
  options: NonNullable<CascaderProps['options']>;
  loading: boolean;
  layoutClassName: string;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  cascaderRef: React.RefObject<GetRef<typeof Cascader>>;
  intl: IntlType;
};

export function FieldCascaderLightEdit(props: Props) {
  const {
    placeholder,
    formItemRender,
    mode,
    label,
    variant,
    options,
    loading,
    layoutClassName,
    open,
    setOpen,
    cascaderRef,
    intl,
    ...rest
  } = props;

  const fieldProps = rest.fieldProps || {};
  let dom: React.ReactNode = (
    <Cascader
      ref={cascaderRef}
      open={open}
      loading={loading}
      placeholder={
        placeholder || intl.getMessage('tableForm.selectPlaceholder', '请选择')
      }
      allowClear={fieldProps?.allowClear !== false}
      {...(fieldProps as Omit<
        import('antd').CascaderProps,
        'multiple' | 'value' | 'defaultValue' | 'onChange'
      >)}
      variant="borderless"
      onOpenChange={(isOpen) => {
        fieldProps?.onOpenChange?.(isOpen);
        setOpen(isOpen);
      }}
      className={clsx(fieldProps?.className, layoutClassName)}
      options={options}
    />
  );

  if (formItemRender) {
    dom =
      formItemRender(
        rest.text,
        { ...fieldProps, mode, options, loading },
        dom,
      ) ?? null;
  }

  const { disabled, value } = fieldProps ?? {};
  const notEmpty = !!value && value?.length !== 0;

  const handleLabelClick = (e?: React.MouseEvent<HTMLSpanElement>) => {
    if (disabled || open || isEmbeddedLightControlClick(e)) return;
    setOpen(true);
    fieldProps?.onOpenChange?.(true);
  };

  return (
    <FieldLabel
      label={label}
      disabled={disabled}
      variant={variant ?? fieldProps?.variant}
      value={notEmpty || open ? wrapEmbeddedLightControl(dom) : null}
      style={
        notEmpty || open
          ? {
              paddingInlineEnd: 0,
            }
          : undefined
      }
      allowClear={false}
      downIcon={notEmpty || open ? false : undefined}
      onClick={handleLabelClick}
    />
  );
}
