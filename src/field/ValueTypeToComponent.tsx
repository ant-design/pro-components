import type { InputProps } from 'antd';
import { Avatar } from 'antd';
import type { ReactNode } from 'react';
import { FieldText } from '.';
import type { ProRenderFieldPropsType } from '../provider/typing/config';
import { pickProProps } from '../utils/pickProProps';
import type { ProFieldBuiltinValueType } from '../utils/typing';
import FieldIndexColumn from './components/IndexColumn';
import {
  FieldCascader,
  FieldCheckbox,
  FieldCode,
  FieldColorPicker,
  FieldDatePicker,
  FieldDigit,
  FieldDigitRange,
  FieldFromNow,
  FieldImage,
  FieldMoney,
  FieldOptions,
  FieldPassword,
  FieldPercent,
  FieldProgress,
  FieldRadio,
  FieldRangePicker,
  FieldRate,
  FieldSecond,
  FieldSegmented,
  FieldSelect,
  FieldSlider,
  FieldSwitch,
  FieldTextArea,
  FieldTimePicker,
  FieldTimeRangePicker,
  FieldTreeSelect,
} from './FieldLoaders';
import { wrapProFieldLight } from './internal/ProFieldLightWrapper';

/**
 * Built-in valueTypes use identical JSX for `render` (read) and `formItemRender` (edit).
 * If a valueType needs different read vs edit behavior, use an explicit
 * `{ render, formItemRender }` object for that key instead.
 */
type FieldTextOf<Component extends React.ElementType> =
  React.ComponentProps<Component>['text'];

type BuiltinProps = Pick<
  import('./types').ProFieldRenderProps,
  'valueEnum' | 'light' | 'mode' | 'fieldProps' | 'isDefaultValueType'
> & { precision?: number; placeholder?: string };
function sameRenderPair<Value>(
  fn: (text: Value, props: BuiltinProps) => ReactNode,
): ProRenderFieldPropsType {
  return {
    render: fn as ProRenderFieldPropsType['render'],
    formItemRender: fn as ProRenderFieldPropsType['formItemRender'],
  };
}

/** 内置 valueType → render / formItemRender；键集合与 {@link ProFieldBuiltinValueType} 一致 */
const ValueTypeToComponentMap: Record<
  ProFieldBuiltinValueType,
  ProRenderFieldPropsType
> = {
  progress: sameRenderPair<FieldTextOf<typeof FieldProgress>>((text, props) => {
    const fieldProps = pickProProps(props.fieldProps);
    const placeholder =
      typeof props.placeholder === 'string' ? props.placeholder : undefined;
    return (
      <FieldProgress
        mode={props.mode}
        text={text}
        placeholder={placeholder}
        fieldProps={fieldProps}
      />
    );
  }),
  money: sameRenderPair<FieldTextOf<typeof FieldMoney>>((text, props) => {
    const fieldProps = pickProProps(props.fieldProps);
    const placeholder =
      typeof props.placeholder === 'string' ? props.placeholder : undefined;
    return (
      <FieldMoney
        mode={props.mode}
        text={text}
        placeholder={placeholder}
        fieldProps={fieldProps}
      />
    );
  }),
  percent: sameRenderPair<FieldTextOf<typeof FieldPercent>>((text, props) => {
    const fieldProps = pickProProps(props.fieldProps);
    const placeholder =
      typeof props.placeholder === 'string' ? props.placeholder : undefined;
    return (
      <FieldPercent
        mode={props.mode}
        text={text}
        placeholder={placeholder}
        fieldProps={fieldProps}
        precision={props.precision}
      />
    );
  }),
  image: sameRenderPair<FieldTextOf<typeof FieldImage>>((text, props) => (
    <FieldImage {...props} text={text} />
  )),
  date: sameRenderPair<FieldTextOf<typeof FieldDatePicker>>((text, props) =>
    wrapProFieldLight(
      props.light,
      <FieldDatePicker format="YYYY-MM-DD" {...props} text={text} />,
    ),
  ),
  dateWeek: sameRenderPair<FieldTextOf<typeof FieldDatePicker>>((text, props) =>
    wrapProFieldLight(
      props.light,
      <FieldDatePicker format="gggg-wo" picker="week" {...props} text={text} />,
    ),
  ),
  dateWeekRange: sameRenderPair<FieldTextOf<typeof FieldRangePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldRangePicker
          format="gggg-wo"
          showTime
          fieldProps={{
            picker: 'week',
            ...(props.fieldProps as Record<string, unknown>),
          }}
          {...props}
          text={text}
        />,
      ),
  ),
  dateMonthRange: sameRenderPair<FieldTextOf<typeof FieldRangePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldRangePicker
          format="YYYY-MM"
          showTime
          fieldProps={{
            picker: 'month',
            ...(props.fieldProps as Record<string, unknown>),
          }}
          {...props}
          text={text}
        />,
      ),
  ),
  dateQuarterRange: sameRenderPair<FieldTextOf<typeof FieldRangePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldRangePicker
          format="YYYY-[Q]Q"
          showTime
          fieldProps={{
            picker: 'quarter',
            ...(props.fieldProps as Record<string, unknown>),
          }}
          {...props}
          text={text}
        />,
      ),
  ),
  dateYearRange: sameRenderPair<FieldTextOf<typeof FieldRangePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldRangePicker
          format="YYYY"
          showTime
          fieldProps={{
            picker: 'year',
            ...(props.fieldProps as Record<string, unknown>),
          }}
          {...props}
          text={text}
        />,
      ),
  ),
  dateMonth: sameRenderPair<FieldTextOf<typeof FieldDatePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldDatePicker
          format="YYYY-MM"
          picker="month"
          {...props}
          text={text}
        />,
      ),
  ),
  dateQuarter: sameRenderPair<FieldTextOf<typeof FieldDatePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldDatePicker
          format="YYYY-[Q]Q"
          picker="quarter"
          {...props}
          text={text}
        />,
      ),
  ),
  dateYear: sameRenderPair<FieldTextOf<typeof FieldDatePicker>>((text, props) =>
    wrapProFieldLight(
      props.light,
      <FieldDatePicker format="YYYY" picker="year" {...props} text={text} />,
    ),
  ),
  dateRange: sameRenderPair<FieldTextOf<typeof FieldRangePicker>>(
    (text, props) => (
      <FieldRangePicker format="YYYY-MM-DD" {...props} text={text} />
    ),
  ),
  dateTime: sameRenderPair<FieldTextOf<typeof FieldDatePicker>>((text, props) =>
    wrapProFieldLight(
      props.light,
      <FieldDatePicker
        format="YYYY-MM-DD HH:mm:ss"
        showTime
        {...props}
        text={text}
      />,
    ),
  ),
  dateTimeRange: sameRenderPair<FieldTextOf<typeof FieldRangePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldRangePicker
          format="YYYY-MM-DD HH:mm:ss"
          showTime
          {...props}
          text={text}
        />,
      ),
  ),
  time: sameRenderPair<FieldTextOf<typeof FieldTimePicker>>((text, props) =>
    wrapProFieldLight(
      props.light,
      <FieldTimePicker format="HH:mm:ss" {...props} text={text} />,
    ),
  ),
  timeRange: sameRenderPair<FieldTextOf<typeof FieldTimeRangePicker>>(
    (text, props) =>
      wrapProFieldLight(
        props.light,
        <FieldTimeRangePicker format="HH:mm:ss" {...props} text={text} />,
      ),
  ),
  fromNow: sameRenderPair<FieldTextOf<typeof FieldFromNow>>((text, props) => (
    <FieldFromNow {...props} text={text} />
  )),
  index: sameRenderPair((text) => (
    <FieldIndexColumn>{(text as number) + 1}</FieldIndexColumn>
  )),
  indexBorder: sameRenderPair((text) => (
    <FieldIndexColumn border>{(text as number) + 1}</FieldIndexColumn>
  )),
  avatar: sameRenderPair((text) => (
    <Avatar src={text as string} size={22} shape="circle" />
  )),
  code: sameRenderPair<FieldTextOf<typeof FieldCode>>((text, props) => (
    <FieldCode {...props} text={text} />
  )),
  jsonCode: sameRenderPair<FieldTextOf<typeof FieldCode>>((text, props) => (
    <FieldCode language="json" {...props} text={text} />
  )),
  textarea: sameRenderPair<FieldTextOf<typeof FieldTextArea>>((text, props) => (
    <FieldTextArea {...props} text={text} />
  )),
  digit: sameRenderPair<FieldTextOf<typeof FieldDigit>>((text, props) => {
    const fieldProps = pickProProps(props.fieldProps);
    const placeholder = Array.isArray(props.placeholder)
      ? props.placeholder[0]
      : typeof props.placeholder === 'string'
        ? props.placeholder
        : undefined;
    const textValue = typeof text === 'number' ? text : Number(text) || 0;
    return (
      <FieldDigit
        text={textValue}
        placeholder={placeholder}
        mode={props.mode}
        fieldProps={fieldProps}
      />
    );
  }),
  digitRange: sameRenderPair<FieldTextOf<typeof FieldDigitRange>>(
    (text, props) => <FieldDigitRange {...props} text={text} />,
  ),
  second: sameRenderPair<FieldTextOf<typeof FieldSecond>>((text, props) => (
    <FieldSecond
      {...props}
      text={text}
      placeholder={props.placeholder as string}
    />
  )),
  select: sameRenderPair<FieldTextOf<typeof FieldSelect>>((text, props) =>
    wrapProFieldLight(props.light, <FieldSelect {...props} text={text} />),
  ),
  text: sameRenderPair<FieldTextOf<typeof FieldSelect>>((text, props) =>
    // #9002 仅缺省 valueType 时才根据 valueEnum 推断为 select（与 AllProField 行为一致）
    'valueEnum' in props && props.isDefaultValueType ? (
      wrapProFieldLight(props.light, <FieldSelect {...props} text={text} />)
    ) : (
      <FieldText
        {...props}
        fieldProps={props.fieldProps as InputProps | undefined}
        text={text as string}
      />
    ),
  ),
  checkbox: sameRenderPair<FieldTextOf<typeof FieldCheckbox>>((text, props) => (
    <FieldCheckbox {...props} text={text} />
  )),
  radio: sameRenderPair<FieldTextOf<typeof FieldRadio>>((text, props) => (
    <FieldRadio {...props} text={text} />
  )),
  radioButton: sameRenderPair<FieldTextOf<typeof FieldRadio>>((text, props) => (
    <FieldRadio radioType="button" {...props} text={text} />
  )),
  rate: sameRenderPair<FieldTextOf<typeof FieldRate>>((text, props) => (
    <FieldRate {...props} text={text} />
  )),
  slider: sameRenderPair<FieldTextOf<typeof FieldSlider>>((text, props) => (
    <FieldSlider {...props} text={text} />
  )),
  switch: sameRenderPair<FieldTextOf<typeof FieldSwitch>>((text, props) => (
    <FieldSwitch {...props} text={text} />
  )),
  option: sameRenderPair<FieldTextOf<typeof FieldOptions>>((text, props) => (
    <FieldOptions {...props} text={text} />
  )),
  password: sameRenderPair<FieldTextOf<typeof FieldPassword>>((text, props) => (
    <FieldPassword {...props} text={text} />
  )),
  cascader: sameRenderPair<FieldTextOf<typeof FieldCascader>>((text, props) => {
    const fieldProps = pickProProps(props.fieldProps);
    const placeholder =
      typeof props.placeholder === 'string' ? props.placeholder : undefined;
    return (
      <FieldCascader
        {...props}
        mode={props.mode}
        text={text}
        placeholder={placeholder}
        fieldProps={fieldProps}
      />
    );
  }),
  treeSelect: sameRenderPair<FieldTextOf<typeof FieldTreeSelect>>(
    (text, props) => <FieldTreeSelect {...props} text={text} />,
  ),
  color: sameRenderPair<FieldTextOf<typeof FieldColorPicker>>((text, props) => (
    <FieldColorPicker {...props} text={text} />
  )),
  segmented: sameRenderPair<FieldTextOf<typeof FieldSegmented>>(
    (text, props) => <FieldSegmented {...props} text={text} />,
  ),
};

export function mergeWithBuiltinValueTypeMap(
  valueTypeMap?: Record<string, ProRenderFieldPropsType>,
): Record<string, ProRenderFieldPropsType> {
  const builtin: Record<string, ProRenderFieldPropsType> =
    ValueTypeToComponentMap;
  const merged: Record<string, ProRenderFieldPropsType> = { ...builtin };
  Object.entries(valueTypeMap || {}).forEach(([key, config]) => {
    const base = builtin[key];
    merged[key] = base
      ? {
          ...base,
          ...config,
          render: config?.render ?? base.render,
          formItemRender: config?.formItemRender ?? base.formItemRender,
        }
      : config;
  });
  return merged;
}

export type ValueTypeRenderFallback = {
  render: NonNullable<ProRenderFieldPropsType['render']>;
  formItemRender: NonNullable<ProRenderFieldPropsType['formItemRender']>;
};

/**
 * Merge the component's own renderers with overrides from the outer
 * `ProProvider.valueTypeMap`, key by key.
 *
 * An entry that is identical to the built-in renderer is not a user override:
 * it is what `ProTable` / `ProDescriptions` / `BetaSchemaForm` inject for every
 * built-in valueType. In that case the component keeps its own renderer so
 * behaviours such as `format`, `picker` or `mergedFieldProps` are not lost.
 */
export function mergeFormValueTypeMap(
  valueTypeMap: Record<string, ProRenderFieldPropsType> | undefined,
  fallbacks: Record<string, ValueTypeRenderFallback>,
): Record<string, ProRenderFieldPropsType> {
  const builtin: Record<string, ProRenderFieldPropsType> =
    ValueTypeToComponentMap;
  const merged: Record<string, ProRenderFieldPropsType> = { ...valueTypeMap };

  Object.entries(fallbacks).forEach(([key, fallback]) => {
    const entry = valueTypeMap?.[key];
    const base = builtin[key];
    const render =
      entry?.render && entry.render !== base?.render
        ? entry.render
        : fallback.render;
    const formItemRender =
      entry?.formItemRender && entry.formItemRender !== base?.formItemRender
        ? entry.formItemRender
        : fallback.formItemRender;
    merged[key] = { ...entry, render, formItemRender };
  });

  return merged;
}

export function withValueTypeOverride(
  valueTypeMap: Record<string, ProRenderFieldPropsType> | undefined,
  valueType: string,
  fallback: NonNullable<ProRenderFieldPropsType['render']>,
): Record<string, ProRenderFieldPropsType> {
  return mergeFormValueTypeMap(valueTypeMap, {
    [valueType]: { render: fallback, formItemRender: fallback },
  });
}

/**
 * 字符串 valueType 命中 valueTypeMap 后，AllProField 传给字段级
 * render / formItemRender 的参数是 { text, fieldProps, mode, ... }；
 * 内部 Field 控件期望的仍是 { mode, ...fieldProps }。只还原字段级回调的
 * 参数形状，全局映射回调的协议保持不变。
 */
export function toFieldCallbackProps(props: Record<string, unknown>) {
  return props && typeof props === 'object' && 'fieldProps' in props
    ? { mode: props.mode, ...(props.fieldProps as Record<string, unknown>) }
    : props;
}

export type FieldLevelRenderer = (
  text: unknown,
  props: Record<string, unknown>,
  dom: React.JSX.Element,
) => ReactNode;

/** 包装字段级回调，空值分支的原有参数结构由 toFieldCallbackProps 原样透传。 */
export function withFieldCallbackProps(
  callback: FieldLevelRenderer | undefined,
) {
  return callback
    ? (text: unknown, props: Record<string, unknown>, dom: React.JSX.Element) =>
        callback(text, toFieldCallbackProps(props), dom)
    : undefined;
}

export default ValueTypeToComponentMap;
