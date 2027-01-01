import { CloseCircleFilled, DownOutlined } from '@ant-design/icons';
import { ConfigProvider } from 'antd';
import { clsx } from 'clsx';
import React, {
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useFieldIntl as useIntl } from '../../../field/internal/useFieldIntl';
import type { SizeType } from '../../antdTypes';
import { useStyle } from './style';

let lastInputModality: 'keyboard' | 'pointer' = 'pointer';
let modalityListenerCount = 0;

const handleGlobalKeyDown = (event: KeyboardEvent) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === 'Tab') {
    lastInputModality = 'keyboard';
  }
};

const handleGlobalPointerDown = () => {
  lastInputModality = 'pointer';
};

const subscribeInputModality = () => {
  if (typeof window === 'undefined') return undefined;
  if (modalityListenerCount === 0) {
    window.addEventListener('keydown', handleGlobalKeyDown, true);
    window.addEventListener('pointerdown', handleGlobalPointerDown, true);
    window.addEventListener('mousedown', handleGlobalPointerDown, true);
    window.addEventListener('touchstart', handleGlobalPointerDown, true);
  }
  modalityListenerCount += 1;
  return () => {
    modalityListenerCount -= 1;
    if (modalityListenerCount === 0) {
      window.removeEventListener('keydown', handleGlobalKeyDown, true);
      window.removeEventListener('pointerdown', handleGlobalPointerDown, true);
      window.removeEventListener('mousedown', handleGlobalPointerDown, true);
      window.removeEventListener('touchstart', handleGlobalPointerDown, true);
      lastInputModality = 'pointer';
    }
  };
};

export type FieldLabelProps = {
  label?: React.ReactNode;
  value?: unknown;
  disabled?: boolean;
  onClear?: () => void;
  size?: SizeType;
  ellipsis?: boolean;
  placeholder?: React.ReactNode;
  className?: string;
  formatter?: (value: unknown) => React.ReactNode;
  style?: React.CSSProperties;
  variant?: 'outlined' | 'borderless' | 'filled' | 'underlined';
  allowClear?: boolean;
  downIcon?: React.ReactNode | false;
  onClick?: (e?: React.MouseEvent<HTMLSpanElement>) => void;
  valueMaxLength?: number;
  /**
   * 点击标签的事件，用来唤醒 down menu 状态
   */
  onLabelClick?: () => void;
};

const FieldLabelFunction: React.ForwardRefRenderFunction<
  unknown,
  FieldLabelProps
> = (props, ref) => {
  const {
    label,
    onClear,
    value,
    disabled,
    onLabelClick,
    ellipsis,
    placeholder,
    className,
    formatter,
    variant,
    style,
    downIcon,
    allowClear = true,
    valueMaxLength = 41,
  } = props;
  const { componentSize } = ConfigProvider?.useConfig?.() || {
    componentSize: 'middle',
  };
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const prefixCls = getPrefixCls('pro-core-field-label');
  const { wrapSSR, hashId } = useStyle(prefixCls);
  const intl = useIntl();
  const clearRef = useRef<HTMLElement>(null);
  const labelRef = useRef<HTMLElement>(null);
  const [keyboardFocused, setKeyboardFocused] = useState(false);

  useEffect(() => subscribeInputModality(), []);
  useEffect(() => {
    if (disabled) setKeyboardFocused(false);
  }, [disabled]);

  useImperativeHandle(ref, () => ({
    labelRef,
    clearRef,
  }));

  const wrapElements = (
    array: (string | React.JSX.Element)[],
  ): React.JSX.Element[] | string => {
    if (array.every((item) => typeof item === 'string')) return array.join(',');

    return array.map((item, index) => {
      const comma = index === array.length - 1 ? '' : ',';
      if (typeof item === 'string') {
        return (
          <span key={index}>
            {item}
            {comma}
          </span>
        );
      }
      return (
        <span key={index} style={{ display: 'flex' }}>
          {item}
          {comma}
        </span>
      );
    });
  };

  const formatterText = (aValue: unknown) => {
    if (formatter) {
      return formatter(aValue);
    }
    return Array.isArray(aValue)
      ? wrapElements(aValue)
      : (aValue as React.ReactNode);
  };

  const getTextByValue = (
    aLabel?: React.ReactNode | React.ReactNode[],
    aValue?: unknown,
  ): React.ReactNode => {
    if (
      aValue !== undefined &&
      aValue !== null &&
      aValue !== '' &&
      (!Array.isArray(aValue) || aValue.length)
    ) {
      const prefix = aLabel ? (
        <span
          onClick={() => {
            onLabelClick?.();
          }}
          className={clsx(`${prefixCls}-text`, hashId)}
        >
          {aLabel}
          {': '}
        </span>
      ) : (
        ''
      );
      const str = formatterText(aValue);
      if (!ellipsis) {
        return (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            {prefix}
            {formatterText(aValue)}
          </span>
        );
      }
      const getText = () => {
        const isArrayValue = Array.isArray(aValue) && aValue.length > 1;
        const unitText = intl.getMessage('form.lightFilter.itemUnit', '项');
        if (
          typeof str === 'string' &&
          str.length > valueMaxLength &&
          isArrayValue
        ) {
          return `...${aValue.length}${unitText}`;
        }
        return '';
      };
      const tail = getText();

      return (
        <span
          title={typeof str === 'string' ? str : undefined}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          {prefix}
          <span style={{ paddingInlineStart: 4, display: 'flex' }}>
            {typeof str === 'string'
              ? str?.toString()?.slice?.(0, valueMaxLength)
              : str}
          </span>
          {tail}
        </span>
      );
    }
    return aLabel || placeholder;
  };

  return wrapSSR(
    <span
      className={clsx(
        prefixCls,
        hashId,
        `${prefixCls}-${props.size ?? componentSize ?? 'middle'}`,
        {
          [`${prefixCls}-${variant || 'borderless'}-active`]:
            (Array.isArray(value) ? value.length > 0 : !!value) || value === 0,
          [`${prefixCls}-active`]:
            (Array.isArray(value) ? value.length > 0 : !!value) || value === 0,
          [`${prefixCls}-disabled`]: disabled,
          [`${prefixCls}-keyboard-focused`]: !disabled && keyboardFocused,
          [`${prefixCls}-${variant}`]: variant,
          [`${prefixCls}-allow-clear`]: allowClear,
        },
        className,
      )}
      style={style}
      ref={labelRef}
      onPointerDown={() => {
        lastInputModality = 'pointer';
        setKeyboardFocused(false);
      }}
      onMouseDown={() => {
        lastInputModality = 'pointer';
        setKeyboardFocused(false);
      }}
      onFocus={(e) => {
        if (disabled) return;
        if (
          labelRef.current &&
          e.target instanceof Node &&
          !labelRef.current.contains(e.target)
        ) {
          return;
        }
        setKeyboardFocused(lastInputModality === 'keyboard');
      }}
      onBlur={(e) => {
        if (
          labelRef.current &&
          e.relatedTarget instanceof Node &&
          labelRef.current.contains(e.relatedTarget)
        ) {
          return;
        }
        setKeyboardFocused(false);
      }}
      onClick={(e) => {
        if (
          labelRef.current &&
          e.target instanceof Node &&
          !labelRef.current.contains(e.target)
        ) {
          return;
        }
        props?.onClick?.(e);
      }}
    >
      {getTextByValue(label, value)}
      {(value || value === 0) && allowClear && (
        <CloseCircleFilled
          role="button"
          title={intl.getMessage('form.lightFilter.clear', '清除')}
          className={clsx(`${prefixCls}-icon`, hashId, `${prefixCls}-close`)}
          onClick={(e) => {
            if (!disabled) onClear?.();
            e.stopPropagation();
          }}
          ref={clearRef}
        />
      )}
      {downIcon !== false
        ? (downIcon ?? (
            <DownOutlined
              className={clsx(
                `${prefixCls}-icon`,
                hashId,
                `${prefixCls}-arrow`,
              )}
            />
          ))
        : null}
    </span>,
  );
};

export const FieldLabel = React.forwardRef(FieldLabelFunction);
