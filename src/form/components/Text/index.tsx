import { omit, useControlledState } from '@rc-component/util';
import type { InputRef } from 'antd';
import { Form, Popover, PopoverProps, type InputProps } from 'antd';
import React, { useCallback, useContext, useMemo, useState } from 'react';
import { FieldText } from '../../../field';
import { FieldPassword } from '../../../field/FieldLoaders';
import {
  mergeFormValueTypeMap,
  withFieldCallbackProps,
  type ValueTypeRenderFallback,
} from '../../../field/ValueTypeToComponent';
import { ProConfigProvider, ProProvider } from '../../../provider';
import type { PasswordProps } from '../../../utils/antdTypes';
import type { ProFormFieldItemProps } from '../../typing';
import ProField from '../Field';

const valueType = 'text' as const;
const TEXT_FALLBACK_VALUE_TYPE_MAP: Record<string, ValueTypeRenderFallback> = {
  text: {
    render: (text, props) => (
      <FieldText
        {...props}
        fieldProps={props.fieldProps as import('antd').InputProps | undefined}
        text={text as string}
      />
    ),
    formItemRender: (text, props) => (
      <FieldText
        {...props}
        fieldProps={props.fieldProps as import('antd').InputProps | undefined}
        text={text as string}
      />
    ),
  },
};
const PASSWORD_FALLBACK_VALUE_TYPE_MAP: Record<
  string,
  ValueTypeRenderFallback
> = {
  password: {
    render: (text, props) => (
      <FieldPassword
        {...props}
        text={text as React.ComponentProps<typeof FieldPassword>['text']}
      />
    ),
    formItemRender: (text, props) => (
      <FieldPassword
        {...props}
        text={text as React.ComponentProps<typeof FieldPassword>['text']}
      />
    ),
  },
};
/**
 * 文本组件
 *
 * @param
 */
type TextFieldRenderer = (
  text: unknown,
  props: Record<string, unknown>,
  dom: React.JSX.Element,
) => React.ReactNode;
type ProFormTextRenderProps = ProFormFieldItemProps<InputProps, InputRef> & {
  render?: TextFieldRenderer;
  formItemRender?: TextFieldRenderer;
};
type TextProFieldCallbacks = {
  render?: TextFieldRenderer;
  formItemRender?: TextFieldRenderer;
};

const ProFormText: React.FC<ProFormTextRenderProps> = ({
  fieldProps,
  proFieldProps,
  render,
  formItemRender,
  ...rest
}: ProFormTextRenderProps) => {
  const proContext = useContext(ProProvider);
  const valueTypeMap = useMemo(
    () =>
      mergeFormValueTypeMap(
        proContext.valueTypeMap,
        TEXT_FALLBACK_VALUE_TYPE_MAP,
      ),
    [proContext.valueTypeMap],
  );
  const fieldRender = useMemo(() => withFieldCallbackProps(render), [render]);
  const fieldFormItemRender = useMemo(
    () => withFieldCallbackProps(formItemRender),
    [formItemRender],
  );
  const wrappedProFieldProps = useMemo(() => {
    if (!proFieldProps) return proFieldProps;
    const { render: proRender, formItemRender: proFormItemRender } =
      proFieldProps as TextProFieldCallbacks;
    const next: Record<string, unknown> = { ...proFieldProps };
    if (proRender) next.render = withFieldCallbackProps(proRender);
    if (proFormItemRender) {
      next.formItemRender = withFieldCallbackProps(proFormItemRender);
    }
    return next;
  }, [proFieldProps]);
  return (
    <ProConfigProvider valueTypeMap={valueTypeMap}>
      <ProField
        valueType={valueType}
        fieldProps={fieldProps}
        fieldConfig={
          {
            valueType,
          } as const
        }
        proFieldProps={wrappedProFieldProps as typeof proFieldProps}
        render={fieldRender}
        formItemRender={fieldFormItemRender}
        {...rest}
      />
    </ProConfigProvider>
  );
};

export type PasswordStatus = 'ok' | 'pass' | 'poor' | undefined;

export type PassWordStrengthProps = {
  statusRender?: (value?: string) => React.ReactNode;
  popoverProps?: PopoverProps;
  strengthText?: React.ReactNode;
};

const PassWordStrength: React.FC<
  PassWordStrengthProps & {
    name?: string[];
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children: React.ReactNode;
  }
> = (props) => {
  const [open, setOpenInner] = useControlledState<boolean>(
    props.open || false,
    props.open,
  );
  const setOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      setOpenInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: boolean) => boolean)(prev)
            : updater;
        props.onOpenChange?.(next);
        return next;
      });
    },
    [props.onOpenChange],
  );
  return (
    <Form.Item shouldUpdate noStyle>
      {(form) => {
        const value = form.getFieldValue(props.name || []) as string;
        return (
          <Popover
            getPopupContainer={(node) => {
              if (node && node.parentNode) {
                return node.parentNode as HTMLElement;
              }
              return node;
            }}
            onOpenChange={(e) => setOpen(e)}
            content={
              <div
                style={{
                  padding: '4px 0',
                }}
              >
                {props.statusRender?.(value)}
                {props.strengthText ? (
                  <div
                    style={{
                      marginTop: 10,
                    }}
                  >
                    <span>{props.strengthText}</span>
                  </div>
                ) : null}
              </div>
            }
            styles={{
              root: {
                width: 240,
              },
            }}
            placement="rightTop"
            {...props.popoverProps}
            open={open}
          >
            {props.children}
          </Popover>
        );
      }}
    </Form.Item>
  );
};

const Password: React.FC<
  ProFormFieldItemProps<PasswordProps & PassWordStrengthProps, InputRef>
> = ({
  fieldProps,
  proFieldProps,
  ...rest
}: ProFormFieldItemProps<PasswordProps & PassWordStrengthProps, InputRef>) => {
  const [open, setOpen] = useState<boolean>(false);
  const proContext = useContext(ProProvider);
  const valueTypeMap = useMemo(
    () =>
      mergeFormValueTypeMap(
        proContext.valueTypeMap,
        PASSWORD_FALLBACK_VALUE_TYPE_MAP,
      ),
    [proContext.valueTypeMap],
  );

  if (fieldProps?.statusRender && rest.name) {
    return (
      <ProConfigProvider valueTypeMap={valueTypeMap}>
        <PassWordStrength
          name={rest.name}
          statusRender={fieldProps?.statusRender}
          popoverProps={fieldProps?.popoverProps}
          strengthText={fieldProps?.strengthText}
          open={open}
          onOpenChange={setOpen}
        >
          <div>
            <ProField
              valueType="password"
              fieldProps={{
                ...omit(fieldProps, [
                  'statusRender',
                  'popoverProps',
                  'strengthText',
                ]),
                onBlur: (e: React.FocusEvent<HTMLInputElement>) => {
                  fieldProps?.onBlur?.(e);
                  setOpen(false);
                },
                onClick: (e: React.MouseEvent<HTMLInputElement>) => {
                  fieldProps?.onClick?.(e);
                  setOpen(true);
                },
              }}
              proFieldProps={proFieldProps}
              fieldConfig={
                {
                  valueType,
                } as const
              }
              {...rest}
            />
          </div>
        </PassWordStrength>
      </ProConfigProvider>
    );
  }

  return (
    <ProConfigProvider valueTypeMap={valueTypeMap}>
      <ProField
        valueType="password"
        fieldProps={fieldProps}
        proFieldProps={proFieldProps}
        fieldConfig={
          {
            valueType,
          } as const
        }
        {...rest}
      />
    </ProConfigProvider>
  );
};

const WrappedProFormText = Object.assign(ProFormText, { Password: Password });

WrappedProFormText.displayName = 'ProFormComponent';

export default WrappedProFormText;
