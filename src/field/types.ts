import type React from 'react';
import type {
  BaseProFieldFC,
  ProFieldFCRenderProps,
  ProRenderFieldPropsType,
} from '../provider';
import type {
  ProFieldRequestData,
  ProFieldTextType,
  ProFieldValueTypeInput,
} from '../utils';

export type ProFieldEmptyText = string | false;

/** 默认的 Field 需要实现的功能 */
export type ProFieldFC<
  T = {},
  FieldProps = object,
> = React.ForwardRefRenderFunction<
  unknown,
  BaseProFieldFC<FieldProps> & ProRenderFieldPropsType & T
>;

/** 轻量筛选的 field 属性 */
export type ProFieldLightProps = {
  lightLabel?: React.RefObject<{
    labelRef: React.RefObject<HTMLElement>;
    clearRef: React.RefObject<HTMLElement>;
  }>;
  labelTrigger?: boolean;
  /**
   * LightFilter 弹层展开状态（#9062）：
   * 弹层内 FieldLabel 的点击被外层接管，内部 open 无法通过点击置位，
   * 无初值时编辑器不渲染。弹层打开时该值为 true，light 编辑组件
   * 应直接进入可编辑态
   */
  popoverOpen?: boolean;
};

/** Value type by function */
export type ProFieldValueTypeFunction<T> = (item: T) => ProFieldValueTypeInput;

/** 传给 ProField 读写渲染函数的合并 props */
export type ProFieldRenderProps = Omit<
  ProFieldFCRenderProps,
  'text' | 'placeholder' | 'fieldProps'
> &
  ProRenderFieldPropsType & {
    fieldProps?: Record<string, unknown> & {
      onChange?(...args: unknown[]): void;
      onBlur?(...args: unknown[]): void;
    };
    onBlur?: (...args: unknown[]) => void;
    /** 从服务器读取选项 */
    request?: ProFieldRequestData;
    emptyText?: React.ReactNode;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    /**
     * #9002 内部标记：valueType 为缺省值（调用方未显式传入）时为 true。
     * 渲染函数依据它决定是否做「valueEnum/request → select」智能推断，
     * 显式传入的 valueType 永远优先。外部无需关心此字段。
     */
    isDefaultValueType?: boolean;
    [key: string]: unknown;
  };

/** ProField 对外 props */
export type ProFieldPropsType = {
  text?: ProFieldTextType;
  valueType?: ProFieldValueTypeInput;
} & ProFieldRenderProps;
