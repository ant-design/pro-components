import { InputNumber, Space } from 'antd';
import React, { MutableRefObject } from 'react';
import type { ProFieldFC } from '../../types';
import type { FieldDigitRangeProps, Value, ValuePair } from './types';

type Props = Parameters<ProFieldFC<FieldDigitRangeProps>>[0] & {
  valuePair: ValuePair | undefined;
  valuePairRef: MutableRefObject<ValuePair | undefined>;
  setValuePair: (next: ValuePair | undefined) => void;
  token: {
    colorBgContainer?: string;
    colorBorder?: string;
    colorTextSecondary?: string;
  };
  placeholderValue: string | string[];
};

export function FieldDigitRangeEdit(props: Props, _ref: React.Ref<unknown>) {
  const {
    text,
    mode: type,
    formItemRender,
    fieldProps,
    separator = '~',
    separatorWidth = 30,
    valuePair,
    valuePairRef,
    setValuePair,
    token,
    placeholderValue,
  } = props;
  const { defaultValue, onBlur, ...restFieldProps } = fieldProps ?? {};

  const normalizeRange = () => {
    if (fieldProps?.readOnly || fieldProps?.disabled) {
      return;
    }
    if (Array.isArray(valuePairRef.current)) {
      const [value0, value1] = valuePairRef.current;
      if (
        typeof value0 === 'number' &&
        typeof value1 === 'number' &&
        value0 > value1
      ) {
        const nextValuePair: ValuePair = [value1, value0];
        valuePairRef.current = nextValuePair;
        setValuePair(nextValuePair);
        return;
      }

      if (value0 === undefined && value1 === undefined) {
        setValuePair(undefined);
      }
    }
  };

  const handleGroupBlur = (event: React.FocusEvent<HTMLElement>) => {
    // 焦点在两个输入框之间切换时不处理，真正离开后再纠正顺序并触发外部 onBlur（含 Form.Item 校验）
    if (!(
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    )) {
      normalizeRange();
      onBlur?.(event as React.FocusEvent<HTMLInputElement>);
    }
  };

  const handlePressEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    // 回车提交不会触发失焦，需在提交前纠正；输入法确认候选的回车除外
    if (!event.nativeEvent.isComposing && event.keyCode !== 229) {
      normalizeRange();
    }
    fieldProps?.onPressEnter?.(event);
  };

  const handleChange = (index: number, changedValue: Value) => {
    const newValuePair = [...(valuePairRef.current || [])];
    newValuePair[index] = changedValue === null ? undefined : changedValue;
    valuePairRef.current = newValuePair;
    setValuePair(newValuePair);
  };

  const getInputNumberPlaceholder = (index: number) =>
    Array.isArray(placeholderValue)
      ? placeholderValue[index]
      : placeholderValue;

  const dom = (
    <Space.Compact block onBlur={handleGroupBlur}>
      <InputNumber<string | number>
        {...restFieldProps}
        placeholder={getInputNumberPlaceholder(0)}
        style={{ width: `calc((100% - ${separatorWidth}px) / 2)` }}
        value={valuePair?.[0]}
        defaultValue={defaultValue?.[0] ?? undefined}
        onChange={(changedValue) => handleChange(0, changedValue)}
        onPressEnter={handlePressEnter}
      />
      <span
        aria-hidden
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: separatorWidth,
          boxSizing: 'border-box',
          border: `1px solid ${token?.colorBorder}`,
          backgroundColor: token?.colorBgContainer,
          color: token?.colorTextSecondary,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        {separator}
      </span>
      <InputNumber<string | number>
        {...restFieldProps}
        placeholder={getInputNumberPlaceholder(1)}
        style={{
          width: `calc((100% - ${separatorWidth}px) / 2)`,
          borderInlineStart: 0,
        }}
        value={valuePair?.[1]}
        defaultValue={defaultValue?.[1] ?? undefined}
        onChange={(changedValue) => handleChange(1, changedValue)}
        onPressEnter={handlePressEnter}
      />
    </Space.Compact>
  );
  if (formItemRender) {
    return formItemRender(text, { ...fieldProps, mode: type }, dom);
  }
  return dom;
}
