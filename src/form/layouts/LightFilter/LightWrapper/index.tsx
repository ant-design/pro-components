import { ConfigProvider } from 'antd';
import { clsx } from 'clsx';
import React, { useContext, useEffect, useMemo, useState } from 'react';
import type {
  SizeType as AntdSizeType,
  TooltipPlacement,
} from '../../../../utils/antdTypes';
import { FieldLabel } from '../../../../utils/components/FieldLabel';
import { FilterDropdown } from '../../../../utils/components/FilterDropdown';
import { getLightFilterRangeDisplayFormat } from '../../../../utils/conversionMomentValue';
import { dateArrayFormatter } from '../../../../utils/dateArrayFormatter';
import { useRefFunction } from '../../../../utils/hooks/useRefFunction';
import type { LightFilterFooterRender } from '../../../typing';
import { useStyle } from './style';

export type SizeType = AntdSizeType;

export type LightWrapperProps = {
  label?: React.ReactNode;
  disabled?: boolean;
  placeholder?: React.ReactNode;
  size?: SizeType;
  value?: unknown;
  onChange?: (value?: unknown) => void;
  onBlur?: (value?: unknown) => void;
  style?: React.CSSProperties;
  className?: string;
  children?: React.ReactNode;
  valuePropName?: string;
  customLightMode?: boolean;
  light?: boolean;
  /**
   * @name 自定义label的值
   *
   * @example <caption>自定义数组的转化</caption>
   * labelFormatter={(value) =>value.join('-')} }
   */
  labelFormatter?: (value: unknown) => React.ReactNode;
  variant?: 'outlined' | 'filled' | 'borderless';
  otherFieldProps?: { onChange?: (...args: unknown[]) => void };
  valueType?: string;
  allowClear?: boolean;
  footerRender?: LightFilterFooterRender;
  placement?: TooltipPlacement;
};

const LightWrapper: React.ForwardRefRenderFunction<
  unknown,
  LightWrapperProps
> = (props) => {
  const {
    label,
    size,
    disabled,
    onChange: propsOnChange,
    className,
    style,
    children,
    valuePropName,
    placeholder,
    labelFormatter,
    variant,
    footerRender,
    allowClear,
    otherFieldProps,
    valueType,
    placement,
    ...rest
  } = props;

  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const prefixCls = getPrefixCls('pro-field-light-wrapper');
  const { wrapSSR, hashId } = useStyle(prefixCls);
  const labelValue = (props as Record<string, unknown>)[valuePropName!];
  const [tempValue, setTempValue] = useState<unknown>(labelValue);
  const [open, setOpen] = useState(false);

  // Form 的 initialValues 是异步注入的，初次渲染时 value 可能还是 undefined，
  // 当 Popover 关闭时同步外部最新值，避免影响编辑中的临时状态
  useEffect(() => {
    if (!open) {
      setTempValue(labelValue);
    }
  }, [labelValue, open]);

  const onChange = useRefFunction((...restParams: unknown[]) => {
    otherFieldProps?.onChange?.(...restParams);
    propsOnChange?.(...restParams);
  });

  /** DateRange的转化，dayjs 的 toString 有点不好用 */
  const labelValueText = useMemo(() => {
    if (!labelValue) return labelValue;
    const lowerValueType = valueType?.toLowerCase?.();
    if (
      lowerValueType?.endsWith('range') &&
      lowerValueType !== 'digitrange' &&
      !labelFormatter
    ) {
      return dateArrayFormatter(
        labelValue as unknown[],
        getLightFilterRangeDisplayFormat(valueType),
      );
    }
    if (Array.isArray(labelValue))
      return labelValue.map((item) => {
        if (typeof item === 'object' && item.label && item.value) {
          return item.label;
        }
        return item;
      });

    return labelValue;
  }, [labelValue, valueType, labelFormatter]);

  return wrapSSR(
    <FilterDropdown
      disabled={disabled}
      open={open}
      onOpenChange={setOpen}
      placement={placement}
      label={
        <FieldLabel
          ellipsis
          size={size}
          onClear={() => {
            onChange?.();
            setTempValue(null);
          }}
          variant={variant}
          style={style}
          className={className}
          label={label}
          placeholder={placeholder}
          value={labelValueText}
          disabled={disabled}
          formatter={labelFormatter}
          allowClear={allowClear}
        />
      }
      footer={{
        onClear: () => setTempValue(null),
        onConfirm: () => {
          onChange?.(tempValue);
          setOpen(false);
        },
      }}
      footerRender={footerRender}
    >
      <div
        className={clsx(`${prefixCls}-container`, hashId, className)}
        style={style}
      >
        {(() => {
          const childElement = children as React.JSX.Element;
          const childProps = childElement.props as {
            variant?: LightWrapperProps['variant'];
            fieldProps?: {
              variant?: LightWrapperProps['variant'];
              onChange?: (...args: unknown[]) => void;
            };
            onChange?: (value: unknown) => void;
          };
          // 弹层内的真实控件跟随解析后的 variant：字段显式设置 > LightWrapper 传入
          // （LightFilter 链路已按 props > 全局 ConfigProvider.variant 合并）> borderless
          const mergedFieldProps = {
            ...childProps?.fieldProps,
            variant:
              (childProps?.fieldProps
                ?.variant as LightWrapperProps['variant']) ??
              variant ??
              ('borderless' as const),
            onChange: (...args: unknown[]) => {
              const e = args[0];
              setTempValue(
                (e as { target?: { value: unknown } })?.target
                  ? (e as { target: { value: unknown } }).target.value
                  : e,
              );
              childProps?.fieldProps?.onChange?.(...args);
            },
          };
          return React.cloneElement(childElement, {
            ...rest,
            ...childProps,
            [valuePropName!]: tempValue,
            onChange: (e: unknown) => {
              setTempValue(
                (e as { target?: { value: unknown } })?.target
                  ? (e as { target: { value: unknown } }).target.value
                  : e,
              );
              childProps?.onChange?.(e);
            },
            variant: childProps?.variant ?? variant ?? ('borderless' as const),
            // #9062 弹层展开时通知内部的 light 编辑组件切换到可编辑态：
            // 内部 FieldLabel 的点击被外层 FilterDropdown label 接管，
            // open 状态无法通过点击传递，无初值时编辑器永不渲染
            popoverOpen: open,
            fieldProps: mergedFieldProps,
          });
        })()}
      </div>
    </FilterDropdown>,
  );
};

export { LightWrapper };
