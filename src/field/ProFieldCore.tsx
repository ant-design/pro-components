import React, { useContext } from 'react';
import { ProConfigContext } from '../provider/context';
import type {
  ProFieldFCRenderProps,
  ProRenderFieldPropsType,
} from '../provider/typing/config';
import useDeepCompareMemo from '../utils/hooks/useDeepCompareMemo';
import { useRefFunction } from '../utils/hooks/useRefFunction';
import { omitUndefined } from '../utils/omitUndefined';
import { pickProProps } from '../utils/pickProProps';
import type { ProFieldTextType, ProFieldValueTypeInput } from '../utils/typing';
import type { ProFieldPropsType, ProFieldRenderProps } from './types';

export type ProFieldRenderText = (
  dataValue: ProFieldTextType,
  valueType: ProFieldValueTypeInput,
  props: ProFieldRenderProps,
  valueTypeMap: Record<string, ProRenderFieldPropsType>,
) => React.ReactNode;

/** 只读 / 编辑使用各自渲染函数，避免在单函数内反复判断 mode */
export type ProFieldDualRender = {
  renderRead: ProFieldRenderText;
  renderEdit: ProFieldRenderText;
};

export function isProFieldDualRender(
  input: ProFieldRenderText | ProFieldDualRender,
): input is ProFieldDualRender {
  return (
    typeof input === 'object' &&
    input !== null &&
    'renderRead' in input &&
    'renderEdit' in input
  );
}

/**
 * @param render 单函数时读写共用（兼容旧用法）；对象时分别指定只读 / 编辑渲染
 * 显式返回组件类型，避免 PropsWithoutRef 对带索引签名的 ProFieldPropsType 执行 Omit 后丢失具名属性。
 */
export function createProField(
  render: ProFieldRenderText | ProFieldDualRender,
): React.ForwardRefExoticComponent<
  ProFieldPropsType & React.RefAttributes<unknown>
> {
  const renderRead = isProFieldDualRender(render) ? render.renderRead : render;
  const renderEdit = isProFieldDualRender(render) ? render.renderEdit : render;

  const ProFieldComponent: React.ForwardRefRenderFunction<
    unknown,
    ProFieldPropsType
  > = (
    {
      text,
      valueType,
      mode = 'read',
      onChange,
      formItemRender,
      value,
      readonly,
      fieldProps: restFieldProps,
      // #8380:Form.Item 经 cloneElement 注入的 onBlur（validateTrigger="onBlur" 时
      // 是 rc-form 的校验触发器）不在 fieldProps 里,不取出会在下方 rest 透传中被丢弃,
      // 导致 onBlur 校验不生效。
      onBlur: injectedOnBlur,
      ...rest
    },
    ref,
  ) => {
    const context = useContext(ProConfigContext);

    const onChangeCallBack = useRefFunction((...restParams: unknown[]) => {
      if (
        restFieldProps &&
        'onChange' in restFieldProps &&
        typeof restFieldProps.onChange === 'function'
      )
        restFieldProps.onChange(...restParams);
      onChange?.(...restParams);
    });

    const onBlurCallBack = useRefFunction((...restParams: unknown[]) => {
      if (
        restFieldProps &&
        'onBlur' in restFieldProps &&
        typeof restFieldProps.onBlur === 'function'
      )
        restFieldProps.onBlur(...restParams);
      injectedOnBlur?.(...restParams);
    });

    const fieldProps: ProFieldRenderProps['fieldProps'] =
      useDeepCompareMemo(() => {
        return value !== undefined || restFieldProps || injectedOnBlur
          ? {
              value,
              ...omitUndefined(restFieldProps ?? {}),
              onChange: onChangeCallBack,
              ...(injectedOnBlur ? { onBlur: onBlurCallBack } : {}),
            }
          : undefined;
      }, [
        value,
        restFieldProps,
        onChangeCallBack,
        onBlurCallBack,
        injectedOnBlur,
      ]);

    const customValueType = Object.keys(context.valueTypeMap || {}).includes(
      String(valueType),
    );

    // #9002 显式传入的 valueType 不再被 valueEnum/request 智能推断覆盖：
    // 仅当调用方未设置 valueType（缺省 'text'）时才允许推断为 select 等类型，
    // 用于区分「用户显式要 text」与「历史默认行为（有 valueEnum 就渲染 select）」
    const isDefaultValueType = valueType === undefined;

    const effectiveMode = readonly ? 'read' : mode;
    /** 取值顺序仍以原始 mode 为准（readonly + mode=edit 时仍按编辑态取 fieldProps.value） */
    const dataValue =
      mode === 'edit' || mode === 'update'
        ? (fieldProps?.value ?? text ?? '')
        : (text ?? fieldProps?.value ?? '');
    const renderFn =
      effectiveMode === 'edit' || effectiveMode === 'update'
        ? renderEdit
        : renderRead;

    const renderedDom = renderFn(
      dataValue as import('../utils').ProFieldTextType,
      valueType || 'text',
      omitUndefined({
        ref,
        ...rest,
        // #9002 标记 valueType 是否为缺省值（undefined 时补 'text'）。
        // AllProField / ValueTypeToComponent 依据此标记决定是否做
        // 「valueEnum/request → select」的智能推断，显式 valueType 优先。
        isDefaultValueType,
        mode: effectiveMode,
        formItemRender: formItemRender
          ? (
              curText: unknown,
              props: ProFieldFCRenderProps,
              dom: React.JSX.Element,
            ) => {
              const { placeholder: _placeholder, ...restProps } = props;
              const newDom = formItemRender(curText, restProps, dom);
              if (React.isValidElement(newDom)) {
                return React.cloneElement(newDom, {
                  ...fieldProps,
                  ...(newDom.props || {}),
                });
              }
              return newDom;
            }
          : undefined,
        placeholder: formItemRender
          ? undefined
          : (rest?.placeholder ?? fieldProps?.placeholder),
        fieldProps: pickProProps(
          omitUndefined({
            ...fieldProps,
            placeholder: formItemRender
              ? undefined
              : (rest?.placeholder ?? fieldProps?.placeholder),
          }),
          customValueType,
        ),
      }) as ProFieldRenderProps,
      context.valueTypeMap || {},
    );

    return <React.Fragment>{renderedDom}</React.Fragment>;
  };

  return React.forwardRef(ProFieldComponent);
}
