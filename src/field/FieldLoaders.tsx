import type { ProFieldValueTypeInput } from '../utils/typing';
import { loadableField } from './internal/loadableField';

export const FieldCascader = /* @__PURE__ */ loadableField(
  () => import('./components/Cascader'),
  (module) => module.default,
);
export const FieldCheckbox = /* @__PURE__ */ loadableField(
  () => import('./components/Checkbox'),
  (module) => module.default,
);
export const FieldCode = /* @__PURE__ */ loadableField(
  () => import('./components/Code'),
  (module) => module.default,
);
export const FieldColorPicker = /* @__PURE__ */ loadableField(
  () => import('./components/ColorPicker'),
  (module) => module.default,
);
export const FieldDatePicker = /* @__PURE__ */ loadableField(
  () => import('./components/DatePicker'),
  (module) => module.default,
);
export const FieldDigit = /* @__PURE__ */ loadableField(
  () => import('./components/Digit'),
  (module) => module.default,
);
export const FieldDigitRange = /* @__PURE__ */ loadableField(
  () => import('./components/DigitRange'),
  (module) => module.default,
);
export const FieldFromNow = /* @__PURE__ */ loadableField(
  () => import('./components/FromNow'),
  (module) => module.default,
);
export const FieldImage = /* @__PURE__ */ loadableField(
  () => import('./components/Image'),
  (module) => module.default,
);
export const FieldMoney = /* @__PURE__ */ loadableField(
  () => import('./components/Money'),
  (module) => module.default,
);
export const FieldOptions = /* @__PURE__ */ loadableField(
  () => import('./components/Options'),
  (module) => module.default,
);
export const FieldPassword = /* @__PURE__ */ loadableField(
  () => import('./components/Password'),
  (module) => module.default,
);
export const FieldPercent = /* @__PURE__ */ loadableField(
  () => import('./components/Percent'),
  (module) => module.default,
);
export const FieldProgress = /* @__PURE__ */ loadableField(
  () => import('./components/Progress'),
  (module) => module.default,
);
export const FieldRadio = /* @__PURE__ */ loadableField(
  () => import('./components/Radio'),
  (module) => module.default,
);
export const FieldRangePicker = /* @__PURE__ */ loadableField(
  () => import('./components/RangePicker'),
  (module) => module.default,
);
export const FieldRate = /* @__PURE__ */ loadableField(
  () => import('./components/Rate'),
  (module) => module.default,
);
export const FieldSecond = /* @__PURE__ */ loadableField(
  () => import('./components/Second'),
  (module) => module.default,
);
export const FieldSegmented = /* @__PURE__ */ loadableField(
  () => import('./components/Segmented'),
  (module) => module.default,
);
export const FieldSelect = /* @__PURE__ */ loadableField(
  () => import('./components/Select'),
  (module) => module.default,
);
export const FieldSlider = /* @__PURE__ */ loadableField(
  () => import('./components/Slider'),
  (module) => module.default,
);
export const FieldSwitch = /* @__PURE__ */ loadableField(
  () => import('./components/Switch'),
  (module) => module.default,
);
export const FieldTextArea = /* @__PURE__ */ loadableField(
  () => import('./components/TextArea'),
  (module) => module.default,
);
export const FieldTimePicker = /* @__PURE__ */ loadableField(
  () => import('./components/TimePicker'),
  (module) => module.default,
);
export const FieldTimeRangePicker = /* @__PURE__ */ loadableField(
  () => import('./components/TimePicker'),
  (module) => module.FieldTimeRangePicker,
);
export const FieldTreeSelect = /* @__PURE__ */ loadableField(
  () => import('./components/TreeSelect'),
  (module) => module.default,
);

const byValueType: Record<string, { preload: () => Promise<void> }> = {
  money: FieldMoney,
  date: FieldDatePicker,
  dateWeek: FieldDatePicker,
  dateMonth: FieldDatePicker,
  dateQuarter: FieldDatePicker,
  dateYear: FieldDatePicker,
  dateTime: FieldDatePicker,
  dateRange: FieldRangePicker,
  dateWeekRange: FieldRangePicker,
  dateMonthRange: FieldRangePicker,
  dateQuarterRange: FieldRangePicker,
  dateYearRange: FieldRangePicker,
  dateTimeRange: FieldRangePicker,
  time: FieldTimePicker,
  timeRange: FieldTimeRangePicker,
  fromNow: FieldFromNow,
  progress: FieldProgress,
  percent: FieldPercent,
  code: FieldCode,
  jsonCode: FieldCode,
  textarea: FieldTextArea,
  digit: FieldDigit,
  digitRange: FieldDigitRange,
  second: FieldSecond,
  select: FieldSelect,
  checkbox: FieldCheckbox,
  radio: FieldRadio,
  radioButton: FieldRadio,
  rate: FieldRate,
  slider: FieldSlider,
  switch: FieldSwitch,
  option: FieldOptions,
  password: FieldPassword,
  image: FieldImage,
  cascader: FieldCascader,
  treeSelect: FieldTreeSelect,
  color: FieldColorPicker,
  segmented: FieldSegmented,
};

export function preloadProFieldValueType(valueType: ProFieldValueTypeInput) {
  const type = typeof valueType === 'object' ? valueType.type : valueType;
  return byValueType[type]?.preload() ?? Promise.resolve();
}

/** Useful for SSR and tests that require an entirely synchronous first render. */
export async function preloadAllProFieldValueTypes() {
  await Promise.all(
    [...new Set(Object.values(byValueType))].map((field) => field.preload()),
  );
}
