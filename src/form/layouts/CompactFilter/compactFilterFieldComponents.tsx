import React from 'react';
import ProFormCascader from '../../components/Cascader';
import ProFormCheckbox from '../../components/Checkbox';
import ProFormDatePicker from '../../components/DatePicker';
import ProFormDateTimePicker from '../../components/DatePicker/DateTimePicker';
import ProFormTimePicker from '../../components/DatePicker/TimePicker';
import ProFormDateRangePicker from '../../components/DateRangePicker';
import { ProFormDateMonthRangePicker } from '../../components/DateRangePicker/DateMonthRangePicker';
import { ProFormDateQuarterRangePicker } from '../../components/DateRangePicker/DateQuarterRangePicker';
import { ProFormDateTimeRangePicker } from '../../components/DateRangePicker/DateTimeRangePicker';
import { ProFormDateWeekRangePicker } from '../../components/DateRangePicker/DateWeekRangePicker';
import { ProFormDateYearRangePicker } from '../../components/DateRangePicker/DateYearRangePicker';
import { ProFormTimeRangePicker } from '../../components/DateRangePicker/TimeRangePicker';
import ProFormDigit from '../../components/Digit';
import ProFormDigitRange from '../../components/Digit/DigitRange';
import ProFormFieldSet from '../../components/FieldSet';
import ProFormSelect from '../../components/Select';
import ProFormSlider from '../../components/Slider';
import ProFormSwitch from '../../components/Switch';
import ProFormText from '../../components/Text';
import ProFormTextArea from '../../components/TextArea';
import ProFormTreeSelect from '../../components/TreeSelect';

/**
 * 字段在 CompactFilter 中的编辑形态（对齐 DevUI CategorySearch）：
 * text 原地编辑、select 单选/多选列表、multiple 复选列表、
 * range 范围面板、generic 通用控件面板。
 */
export type CompactFilterFieldKind =
  'text' | 'select' | 'multiple' | 'range' | 'generic';

/**
 * 与 LightFilter 字段助手同构的包装：透传 props，并以 light 模式渲染字段。
 * 同时在包装组件上标记编辑形态，CompactFilter 据此决定标签的编辑面板。
 */
const createCompactFilterField = (
  Field: React.ComponentType<Record<string, unknown>>,
  kind: CompactFilterFieldKind,
  options?: { password?: boolean; valueType?: string },
) => {
  const FieldWrapper = (props: Record<string, unknown>) => {
    const { proFieldProps, ...rest } = props;
    return (
      <Field
        {...rest}
        proFieldProps={{ light: true, ...(proFieldProps as object) }}
      />
    );
  };
  FieldWrapper.displayName = 'CompactFilterField';
  (
    FieldWrapper as { compactFilterKind?: CompactFilterFieldKind }
  ).compactFilterKind = kind;
  if (options?.valueType) {
    (
      FieldWrapper as { compactFilterValueType?: string }
    ).compactFilterValueType = options.valueType;
  }
  if (options?.password) {
    (
      FieldWrapper as { compactFilterPassword?: boolean }
    ).compactFilterPassword = true;
  }
  return FieldWrapper;
};

/** 挂在 `CompactFilter` 上的字段助手（`CompactFilter.select` 等），清单与 LightFilter 对齐 */
export const compactFilterFieldComponents = {
  input: createCompactFilterField(ProFormText, 'text', { valueType: 'text' }),
  password: createCompactFilterField(ProFormText.Password, 'text', {
    password: true,
    valueType: 'password',
  }),
  text: createCompactFilterField(ProFormText, 'text', { valueType: 'text' }),
  textArea: createCompactFilterField(ProFormTextArea, 'text', {
    valueType: 'textarea',
  }),
  select: createCompactFilterField(ProFormSelect, 'select', {
    valueType: 'select',
  }),
  searchSelect: createCompactFilterField(ProFormSelect.SearchSelect, 'select', {
    valueType: 'select',
  }),
  treeSelect: createCompactFilterField(ProFormTreeSelect, 'generic', {
    valueType: 'treeSelect',
  }),
  cascader: createCompactFilterField(ProFormCascader, 'generic', {
    valueType: 'cascader',
  }),
  digit: createCompactFilterField(ProFormDigit, 'generic', {
    valueType: 'digit',
  }),
  digitRange: createCompactFilterField(ProFormDigitRange, 'range', {
    valueType: 'digitRange',
  }),
  slider: createCompactFilterField(ProFormSlider, 'generic', {
    valueType: 'slider',
  }),
  date: createCompactFilterField(ProFormDatePicker, 'generic', {
    valueType: 'date',
  }),
  dateTime: createCompactFilterField(ProFormDateTimePicker, 'generic', {
    valueType: 'dateTime',
  }),
  time: createCompactFilterField(ProFormTimePicker, 'generic', {
    valueType: 'time',
  }),
  timeRange: createCompactFilterField(ProFormTimeRangePicker, 'range', {
    valueType: 'timeRange',
  }),
  dateRange: createCompactFilterField(ProFormDateRangePicker, 'range', {
    valueType: 'dateRange',
  }),
  dateTimeRange: createCompactFilterField(ProFormDateTimeRangePicker, 'range', {
    valueType: 'dateTimeRange',
  }),
  weekRange: createCompactFilterField(ProFormDateWeekRangePicker, 'range', {
    valueType: 'dateWeekRange',
  }),
  monthRange: createCompactFilterField(ProFormDateMonthRangePicker, 'range', {
    valueType: 'dateMonthRange',
  }),
  quarterRange: createCompactFilterField(
    ProFormDateQuarterRangePicker,
    'range',
    { valueType: 'dateQuarterRange' },
  ),
  yearRange: createCompactFilterField(ProFormDateYearRangePicker, 'range', {
    valueType: 'dateYearRange',
  }),
  timePickerRange: createCompactFilterField(
    ProFormTimePicker.RangePicker,
    'range',
    { valueType: 'timeRange' },
  ),
  checkboxGroup: createCompactFilterField(ProFormCheckbox.Group, 'multiple', {
    valueType: 'checkbox',
  }),
  fieldSet: createCompactFilterField(ProFormFieldSet, 'generic', {
    valueType: 'fieldSet',
  }),
  switch: createCompactFilterField(ProFormSwitch, 'generic', {
    valueType: 'switch',
  }),
} as const;

export const isSearchSelect = (type: unknown) =>
  type === compactFilterFieldComponents.searchSelect ||
  type === ProFormSelect.SearchSelect;
