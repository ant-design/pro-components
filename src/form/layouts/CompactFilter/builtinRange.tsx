import { omit } from '@rc-component/util';
import type { ConfigProviderProps } from 'antd';
import { DatePicker, InputNumber, TimePicker } from 'antd';
import { clsx } from 'clsx';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import React from 'react';
import '../../../field/initDayjs';
import type { IntlType } from '../../../provider';
import { isDeepEqualReact } from '../../../utils/isDeepEqualReact';
import { parseValueToDay } from '../../../utils/parseValueToMoment';
import stringify from '../../../utils/stringify';
import type { FieldMeta } from './utils';
import {
  formatDateLike,
  getFieldProps,
  isEmptyValue,
  resolveDateFormat,
  resolveDateParseFormats,
} from './utils';

export type BuiltinDateRangeType =
  | 'dateRange'
  | 'dateTimeRange'
  | 'timeRange'
  | 'dateWeekRange'
  | 'dateMonthRange'
  | 'dateQuarterRange'
  | 'dateYearRange';

export type BuiltinRangeType = 'digitRange' | BuiltinDateRangeType;

const builtinRangeTypes = new Set<string>([
  'digitRange',
  'dateRange',
  'dateTimeRange',
  'timeRange',
  'dateWeekRange',
  'dateMonthRange',
  'dateQuarterRange',
  'dateYearRange',
]);

export const isBuiltinRangeType = (
  valueType: string,
): valueType is BuiltinRangeType => builtinRangeTypes.has(valueType);

const pickerToRangeType: Partial<Record<string, BuiltinDateRangeType>> = {
  time: 'timeRange',
  week: 'dateWeekRange',
  month: 'dateMonthRange',
  quarter: 'dateQuarterRange',
  year: 'dateYearRange',
};

export const resolveEffectiveRangeType = (
  rangeType: BuiltinRangeType,
  fieldProps?: Record<string, unknown>,
): BuiltinRangeType => {
  if (rangeType === 'digitRange') return rangeType;
  const picker = fieldProps?.picker;
  if (picker === 'date') {
    return rangeType === 'dateTimeRange' ? 'dateTimeRange' : 'dateRange';
  }
  if (typeof picker === 'string' && picker in pickerToRangeType) {
    return pickerToRangeType[picker] as BuiltinDateRangeType;
  }
  return rangeType;
};

export const hasRangeShowTime = (
  rangeType: BuiltinRangeType,
  fieldProps?: Record<string, unknown>,
): boolean => {
  const effectiveRangeType = resolveEffectiveRangeType(rangeType, fieldProps);
  if (effectiveRangeType === 'dateTimeRange') {
    return fieldProps?.showTime !== false;
  }
  if (effectiveRangeType === 'dateRange') {
    return Boolean(fieldProps?.showTime);
  }
  return false;
};

const dateRangeUnit: Record<
  Exclude<BuiltinDateRangeType, 'timeRange'>,
  'day' | 'week' | 'month' | 'quarter' | 'year'
> = {
  dateRange: 'day',
  dateTimeRange: 'day',
  dateWeekRange: 'week',
  dateMonthRange: 'month',
  dateQuarterRange: 'quarter',
  dateYearRange: 'year',
};

const dateRangePickerMode: Partial<
  Record<BuiltinDateRangeType, 'week' | 'month' | 'quarter' | 'year'>
> = {
  dateWeekRange: 'week',
  dateMonthRange: 'month',
  dateQuarterRange: 'quarter',
  dateYearRange: 'year',
};

const antdToDayjsLocaleMap: Record<string, string> = {
  bn_BD: 'bn-bd',
  by_BY: 'be',
  en_GB: 'en-gb',
  en_US: 'en',
  fr_BE: 'fr',
  fr_CA: 'fr-ca',
  hy_AM: 'hy-am',
  kmr_IQ: 'ku',
  nl_BE: 'nl-be',
  pt_BR: 'pt-br',
  zh_CN: 'zh-cn',
  zh_HK: 'zh-hk',
  zh_TW: 'zh-tw',
};

const toDayjsLocale = (antdPickerLocale?: string): string | undefined => {
  if (!antdPickerLocale) return undefined;
  return (
    antdToDayjsLocaleMap[antdPickerLocale] ??
    antdPickerLocale.split('_')[0]?.toLowerCase()
  );
};

const getWeekStartDay = (date: Dayjs, antdPickerLocale?: string): Dayjs => {
  const dayjsLocale = toDayjsLocale(antdPickerLocale);
  const localized = dayjsLocale ? date.locale(dayjsLocale) : date;
  if (typeof localized.weekday === 'function') {
    return localized.weekday(0);
  }
  return localized.startOf('week');
};

export const compareDateByUnit = (
  a: Dayjs,
  b: Dayjs,
  unit: 'day' | 'week' | 'month' | 'quarter' | 'year',
  antdPickerLocale?: string,
): number => {
  if (unit === 'quarter') {
    return (
      a.year() * 4 +
      Math.floor(a.month() / 3) -
      (b.year() * 4 + Math.floor(b.month() / 3))
    );
  }
  if (unit === 'week') {
    const startA = getWeekStartDay(a, antdPickerLocale);
    const startB = getWeekStartDay(b, antdPickerLocale);
    return compareDateByUnit(startA, startB, 'day');
  }
  if (a.isBefore(b, unit)) return -1;
  if (a.isAfter(b, unit)) return 1;
  return 0;
};

type TimePrecision = 'hour' | 'minute' | 'second';

const resolveTimePrecision = (format?: string): TimePrecision => {
  if (!format) return 'second';
  if (/[sS]/.test(format)) return 'second';
  if (/m/.test(format)) return 'minute';
  if (/[hHk]/.test(format)) return 'hour';
  return 'second';
};

const compareTimeOfDay = (
  a: Dayjs,
  b: Dayjs,
  precision: TimePrecision,
): number => {
  const toScalar = (date: Dayjs) => {
    if (precision === 'hour') return date.hour();
    if (precision === 'minute') return date.hour() * 60 + date.minute();
    return date.hour() * 3600 + date.minute() * 60 + date.second();
  };
  return toScalar(a) - toScalar(b);
};

const parseWeekString = (
  text: string,
  antdPickerLocale?: string,
): Dayjs | null => {
  const trimmed = text.trim();
  const isoMatch = /^(\d{4})-W(\d{1,2})$/i.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const week = Number(isoMatch[2]);
    if (week >= 1 && week <= 53) {
      const candidate = dayjs()
        .year(year)
        .month(0)
        .date(4)
        .startOf('day')
        .isoWeek(week)
        .startOf('isoWeek');
      if (
        candidate.isValid() &&
        candidate.isoWeekYear() === year &&
        candidate.isoWeek() === week
      ) {
        return candidate;
      }
    }
    return null;
  }
  const localMatch = /^(\d{4})-(\d{1,2})(st|nd|rd|th|周|週)?$/i.exec(trimmed);
  if (localMatch) {
    const year = Number(localMatch[1]);
    const week = Number(localMatch[2]);
    const suffix = localMatch[3];
    if (week >= 1 && week <= 54) {
      const dayjsLocale = toDayjsLocale(antdPickerLocale);
      const locales = (dayjs as unknown as { Ls?: Record<string, unknown> }).Ls;
      const hasRegisteredLocale = !!(dayjsLocale && locales?.[dayjsLocale]);
      // 中文周（周/週）在当前 dayjs 实例未注册对应 locale 时按 ISO 周（周一起始、yearStart=4）兜底，
      // 避免回退到 en 周日起始导致落入前一周。
      if (!hasRegisteredLocale && (suffix === '周' || suffix === '週')) {
        if (week <= 53) {
          const iso = dayjs()
            .year(year)
            .month(0)
            .date(4)
            .startOf('day')
            .isoWeek(week)
            .startOf('isoWeek');
          if (
            iso.isValid() &&
            iso.isoWeekYear() === year &&
            iso.isoWeek() === week
          ) {
            return iso;
          }
        }
        return null;
      }
      let base = dayjs().year(year).month(0).date(1).startOf('day');
      if (dayjsLocale) base = base.locale(dayjsLocale);
      for (let offset = -1; offset <= 54; offset += 1) {
        const candidate = base.add(offset, 'week');
        if (candidate.weekYear() === year && candidate.week() === week) {
          // 优先返回周中（周四），避免 Sunday-start 与 Monday-start 边界差一天落到相邻周
          const mid = candidate.isoWeekday(4);
          return mid.weekYear() === year && mid.week() === week
            ? mid
            : candidate;
        }
      }
    }
  }
  return null;
};

const parseQuarterString = (text: string): Dayjs | null => {
  const match = /^(\d{4})-Q([1-4])$/i.exec(text.trim());
  if (!match) return null;
  const parsed = dayjs()
    .year(Number(match[1]))
    .month((Number(match[2]) - 1) * 3)
    .date(1)
    .startOf('day');
  return parsed.isValid() ? parsed : null;
};

export const resolveRangeDisabled = (
  disabled: unknown,
  interactiveDisabled: boolean,
): [boolean, boolean] => {
  if (interactiveDisabled) return [true, true];
  if (Array.isArray(disabled)) {
    return [Boolean(disabled[0]), Boolean(disabled[1])];
  }
  const flag = Boolean(disabled);
  return [flag, flag];
};

/** allowEmpty 显式禁止的端点；未配置时返回 null，沿用单边范围可用的默认行为 */
export const resolveRangeAllowEmpty = (
  allowEmpty: unknown,
): [boolean, boolean] | null => {
  if (allowEmpty === undefined || allowEmpty === null) return null;
  if (Array.isArray(allowEmpty)) {
    return [allowEmpty[0] !== false, allowEmpty[1] !== false];
  }
  const flag = allowEmpty !== false;
  return [flag, flag];
};

export type RejectedEmptySides = {
  /** 被拒绝时所在的编辑会话（面板实例的 key）；换了会话就不再显示 */
  session: number;
  sides: [boolean, boolean];
  /** 被拒绝时两端的草稿序列化值，用来判断端点之后是否被改动过 */
  draftKeys: [string, string];
};

/** 草稿端点的比较用序列化值；空端点统一成空串，读写两侧都走这里 */
const draftKeyOf = (value: unknown): string => stringify(value) ?? '';

export const getRejectedDraftKeys = (
  draft: [unknown, unknown],
): [string, string] => [draftKeyOf(draft[0]), draftKeyOf(draft[1])];

/** 非空范围里被 allowEmpty 显式禁止、却还空着的端点；未配置 allowEmpty 时不会命中 */
export const getForbiddenEmptySides = (
  draft: [unknown, unknown],
  allowEmpty: unknown,
): [boolean, boolean] | null => {
  const sides = resolveRangeAllowEmpty(allowEmpty);
  if (!sides) return null;
  const startEmpty = isEmptyValue(draft[0]);
  const endEmpty = isEmptyValue(draft[1]);
  if (startEmpty && endEmpty) return null;
  const violated: [boolean, boolean] = [
    sides[0] === false && startEmpty,
    sides[1] === false && endEmpty,
  ];
  return violated[0] || violated[1] ? violated : null;
};

/** 与 RangePicker 一致：字符串 id 落在起始端，{ start, end } 分别落到两端 */
const resolveSideId = (raw: unknown, side: 0 | 1): string | undefined => {
  if (typeof raw === 'string') return side === 0 ? raw : undefined;
  if (!raw || typeof raw !== 'object') return undefined;
  const value = (raw as { start?: unknown; end?: unknown })[
    side === 0 ? 'start' : 'end'
  ];
  return typeof value === 'string' ? value : undefined;
};

const isEmptyEndpoint = (value: unknown) =>
  value === null || value === undefined;

const isSameEndpoint = (a: unknown, b: unknown): boolean => {
  // 表单把空端点存成 null，草稿归一后是 undefined，两者都表示该端点为空
  if (isEmptyEndpoint(a) || isEmptyEndpoint(b)) {
    return isEmptyEndpoint(a) && isEmptyEndpoint(b);
  }
  // Dayjs 的内容不可枚举，同一时刻的两个实例要按时间戳比较；其它端点一律深比较。
  // 不能用「有 valueOf()」判断日期：普通对象的 valueOf() 返回自身，
  // normalize / getValueProps 每次重建的对象会被当成不同
  if (dayjs.isDayjs(a) && dayjs.isDayjs(b)) return a.valueOf() === b.valueOf();
  return isDeepEqualReact(a, b);
};

/** 范围确认的最终值是否与表单当前值相同：数组逐端点比较，其余深比较 */
export const isSameRangeValue = (a: unknown, b: unknown): boolean => {
  if (Array.isArray(a) && Array.isArray(b)) {
    return (
      a.length === b.length &&
      a.every((item, index) => isSameEndpoint(item, b[index]))
    );
  }
  return isDeepEqualReact(a, b);
};

export type ConvertValueTypeCache = Map<
  string,
  { source: string; target: string }
>;

const getControlValueType = (value: unknown): string => {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
};

export const resolveRangeControlValue = (
  field: FieldMeta,
  rawValue: unknown,
  allValues?: Record<string, unknown>,
  convertValueTypeCache?: ConvertValueTypeCache,
): unknown => {
  const elementProps = field.element.props as Record<string, unknown>;
  const formItemProps = field.element.props.formItemProps;
  const convertValue = (formItemProps?.convertValue ??
    elementProps.convertValue) as
    | ((
        value: unknown,
        namePath: unknown,
        entity?: Record<string, unknown>,
      ) => unknown)
    | undefined;
  let nextValue = rawValue;
  if (typeof convertValue === 'function') {
    const valueType = getControlValueType(rawValue);
    const cachedTypes = convertValueTypeCache?.get(field.key);
    const shouldReuseComponentValue = Boolean(
      cachedTypes &&
      cachedTypes.source !== cachedTypes.target &&
      valueType === cachedTypes.target,
    );
    if (!shouldReuseComponentValue) {
      const converted = convertValue(rawValue, field.namePath, allValues);
      nextValue = converted ?? rawValue;
      const targetType = getControlValueType(nextValue);
      if (convertValueTypeCache && (valueType !== targetType || !cachedTypes)) {
        convertValueTypeCache.set(field.key, {
          source: valueType,
          target: targetType,
        });
      }
    }
  }
  const getValueProps = (formItemProps?.getValueProps ??
    elementProps.getValueProps) as
    ((value: unknown) => Record<string, unknown> | undefined) | undefined;
  if (typeof getValueProps !== 'function') return nextValue;
  const mapped = getValueProps(nextValue);
  if (!mapped || typeof mapped !== 'object') return nextValue;
  const valuePropName =
    (typeof formItemProps?.valuePropName === 'string' &&
      formItemProps.valuePropName) ||
    (typeof elementProps.valuePropName === 'string' &&
      elementProps.valuePropName) ||
    'value';
  return valuePropName in mapped ? mapped[valuePropName] : nextValue;
};

export const toRangeDraft = (
  field: FieldMeta,
  raw: unknown,
  antdPickerLocale?: string,
): [unknown, unknown] => {
  const pair = Array.isArray(raw) ? raw : [];
  if (field.valueType === 'digitRange') {
    const start = isEmptyValue(pair[0]) ? undefined : pair[0];
    const end = isEmptyValue(pair[1]) ? undefined : pair[1];
    return [start, end];
  }
  const fieldProps = getFieldProps(field.element);
  const effectiveType = isBuiltinRangeType(field.valueType)
    ? resolveEffectiveRangeType(field.valueType, fieldProps)
    : field.valueType;
  const parseFormats = resolveDateParseFormats(field.element, effectiveType);
  const parse = (item: unknown) => {
    if (isEmptyValue(item)) return null;
    if (typeof item === 'string') {
      if (effectiveType === 'dateWeekRange') {
        const weekDay = parseWeekString(item, antdPickerLocale);
        if (weekDay) return weekDay;
      }
      if (effectiveType === 'dateQuarterRange') {
        const quarterDay = parseQuarterString(item);
        if (quarterDay) return quarterDay;
      }
    }
    const parsed = parseValueToDay(
      item as string | number | Dayjs | Date,
      parseFormats,
    );
    return parsed && !Array.isArray(parsed) && parsed.isValid() ? parsed : null;
  };
  return [parse(pair[0]), parse(pair[1])];
};

const isDateTimeRangeReversed = (
  field: FieldMeta,
  startDay: Dayjs,
  endDay: Dayjs,
  antdPickerLocale?: string,
): boolean => {
  const fieldProps = getFieldProps(field.element) ?? {};
  const rawValueType = field.valueType;
  const valueType = isBuiltinRangeType(rawValueType)
    ? resolveEffectiveRangeType(rawValueType, fieldProps)
    : rawValueType;
  if (valueType === 'timeRange') {
    const format = resolveDateFormat(field.element, valueType);
    const precision = resolveTimePrecision(format);
    return compareTimeOfDay(endDay, startDay, precision) < 0;
  }
  if (
    isBuiltinRangeType(valueType) &&
    valueType !== 'digitRange' &&
    valueType !== 'timeRange'
  ) {
    if (hasRangeShowTime(valueType, fieldProps)) {
      const showTimeObj =
        fieldProps.showTime && typeof fieldProps.showTime === 'object'
          ? (fieldProps.showTime as { format?: unknown })
          : undefined;
      const timeFormat =
        typeof showTimeObj?.format === 'string'
          ? showTimeObj.format
          : resolveDateFormat(field.element, valueType);
      const precision = resolveTimePrecision(timeFormat);
      return endDay.isBefore(startDay, precision);
    }
    const unit = dateRangeUnit[valueType];
    return compareDateByUnit(endDay, startDay, unit, antdPickerLocale) < 0;
  }
  return false;
};

export const isLockedRangeDraftReversed = (
  field: FieldMeta,
  draft: [unknown, unknown],
  interactiveDisabled: boolean,
  antdPickerLocale?: string,
): boolean => {
  const start = isEmptyValue(draft[0]) ? undefined : draft[0];
  const end = isEmptyValue(draft[1]) ? undefined : draft[1];
  if (start === undefined || end === undefined) return false;
  const fieldProps = getFieldProps(field.element) ?? {};
  if (fieldProps.order === false) return false;
  const [startDisabled, endDisabled] = resolveRangeDisabled(
    fieldProps.disabled,
    interactiveDisabled,
  );
  if (startDisabled === endDisabled) return false;
  const rawValueType = field.valueType;
  const valueType = isBuiltinRangeType(rawValueType)
    ? resolveEffectiveRangeType(rawValueType, fieldProps)
    : rawValueType;
  if (valueType === 'digitRange') return false;
  const startDay = start as Dayjs;
  const endDay = end as Dayjs;
  if (
    typeof startDay?.isBefore !== 'function' ||
    typeof endDay?.isBefore !== 'function'
  ) {
    return false;
  }
  return isDateTimeRangeReversed(field, startDay, endDay, antdPickerLocale);
};

export const normalizeRangeOnConfirm = (
  field: FieldMeta,
  draft: [unknown, unknown],
  interactiveDisabled: boolean,
  antdPickerLocale?: string,
): [unknown, unknown] | undefined => {
  const start = isEmptyValue(draft[0]) ? undefined : draft[0];
  const end = isEmptyValue(draft[1]) ? undefined : draft[1];
  if (start === undefined && end === undefined) return undefined;
  if (start === undefined || end === undefined) return [start, end];

  const fieldProps = getFieldProps(field.element) ?? {};
  if (fieldProps.order === false) return [start, end];
  const [startDisabled, endDisabled] = resolveRangeDisabled(
    fieldProps.disabled,
    interactiveDisabled,
  );
  // 任一端点被单独禁用时不自动交换，避免覆盖锁定端点
  if (startDisabled || endDisabled) return [start, end];

  const rawValueType = field.valueType;
  const valueType = isBuiltinRangeType(rawValueType)
    ? resolveEffectiveRangeType(rawValueType, fieldProps)
    : rawValueType;
  if (valueType === 'digitRange') {
    const startNum = Number(start);
    const endNum = Number(end);
    if (
      Number.isFinite(startNum) &&
      Number.isFinite(endNum) &&
      startNum > endNum
    ) {
      return [end, start];
    }
    return [start, end];
  }

  const startDay = start as Dayjs;
  const endDay = end as Dayjs;
  if (
    typeof startDay?.isBefore !== 'function' ||
    typeof endDay?.isBefore !== 'function'
  ) {
    return [start, end];
  }

  if (isDateTimeRangeReversed(field, startDay, endDay, antdPickerLocale)) {
    return [endDay, startDay];
  }
  return [startDay, endDay];
};

export const notifyRangeFieldOnChange = (
  field: FieldMeta,
  nextValue: unknown,
): void => {
  const fieldProps = getFieldProps(field.element);
  const userOnChange = fieldProps?.onChange;
  if (typeof userOnChange !== 'function') return;
  if (field.valueType === 'digitRange') {
    (userOnChange as (value: unknown) => void)(nextValue);
    return;
  }
  if (!Array.isArray(nextValue) || isEmptyValue(nextValue)) {
    (userOnChange as (dates: null, dateStrings: [string, string]) => void)(
      null,
      ['', ''],
    );
    return;
  }
  const effectiveType = isBuiltinRangeType(field.valueType)
    ? resolveEffectiveRangeType(field.valueType, fieldProps)
    : field.valueType;
  const start = (nextValue[0] as Dayjs | undefined) ?? null;
  const end = (nextValue[1] as Dayjs | undefined) ?? null;
  const startStr =
    start && typeof start.format === 'function'
      ? formatDateLike(field.element, start, effectiveType)
      : '';
  const endStr =
    end && typeof end.format === 'function'
      ? formatDateLike(field.element, end, effectiveType)
      : '';
  (
    userOnChange as (
      dates: [Dayjs | null, Dayjs | null],
      dateStrings: [string, string],
    ) => void
  )([start, end], [startStr, endStr]);
};

export const notifyRangeFieldOnOk = (
  field: FieldMeta,
  nextValue: unknown,
): void => {
  if (field.valueType === 'digitRange') return;
  const fieldProps = getFieldProps(field.element);
  const userOnOk = fieldProps?.onOk;
  if (typeof userOnOk !== 'function') return;
  if (!Array.isArray(nextValue) || isEmptyValue(nextValue)) {
    (userOnOk as (dates: [Dayjs | null, Dayjs | null]) => void)([null, null]);
    return;
  }
  const start = (nextValue[0] as Dayjs | undefined) ?? null;
  const end = (nextValue[1] as Dayjs | undefined) ?? null;
  (userOnOk as (dates: [Dayjs | null, Dayjs | null]) => void)([start, end]);
};

export const resolveRangeLabels = (
  valueType: BuiltinRangeType,
  intl: IntlType,
  antdLocale?: ConfigProviderProps['locale'],
): [string, string] => {
  const isZh = intl.locale.toLowerCase().startsWith('zh');
  const dpLang = antdLocale?.DatePicker?.lang;
  const tpLocale = antdLocale?.TimePicker;
  switch (valueType) {
    case 'digitRange':
      return isZh ? ['最小值', '最大值'] : ['Min', 'Max'];
    case 'dateRange':
      return (
        (dpLang?.rangePlaceholder as [string, string] | undefined) ??
        (isZh ? ['开始日期', '结束日期'] : ['Start date', 'End date'])
      );
    case 'dateTimeRange':
      return isZh ? ['开始时间', '结束时间'] : ['Start time', 'End time'];
    case 'timeRange':
      return (
        (tpLocale?.rangePlaceholder as [string, string] | undefined) ??
        (isZh ? ['开始时间', '结束时间'] : ['Start time', 'End time'])
      );
    case 'dateWeekRange':
      return (
        (dpLang?.rangeWeekPlaceholder as [string, string] | undefined) ??
        (isZh ? ['开始周', '结束周'] : ['Start week', 'End week'])
      );
    case 'dateMonthRange':
      return (
        (dpLang?.rangeMonthPlaceholder as [string, string] | undefined) ??
        (isZh ? ['开始月份', '结束月份'] : ['Start month', 'End month'])
      );
    case 'dateQuarterRange':
      return (
        (dpLang?.rangeQuarterPlaceholder as [string, string] | undefined) ??
        (isZh ? ['开始季度', '结束季度'] : ['Start quarter', 'End quarter'])
      );
    case 'dateYearRange':
      return (
        (dpLang?.rangeYearPlaceholder as [string, string] | undefined) ??
        (isZh ? ['开始年份', '结束年份'] : ['Start year', 'End year'])
      );
    default:
      return isZh ? ['开始', '结束'] : ['Start', 'End'];
  }
};

const resolveSideShowTime = (
  rawShowTime: unknown,
  side: 0 | 1,
): React.ComponentProps<typeof DatePicker>['showTime'] => {
  if (!rawShowTime || typeof rawShowTime !== 'object') {
    return rawShowTime as React.ComponentProps<typeof DatePicker>['showTime'];
  }
  const config = { ...(rawShowTime as Record<string, unknown>) };
  if (Array.isArray(config.defaultValue)) {
    config.defaultValue = config.defaultValue[side];
  }
  if (Array.isArray(config.defaultOpenValue)) {
    config.defaultOpenValue = config.defaultOpenValue[side];
  }
  return config as React.ComponentProps<typeof DatePicker>['showTime'];
};

const resolveSideTuple = <T,>(raw: unknown, side: 0 | 1): T | undefined => {
  if (Array.isArray(raw)) {
    return raw[side] as T | undefined;
  }
  return raw as T | undefined;
};

type RangeSide = 'start' | 'end';

type RangeDisabledTimeFn = (
  date: Dayjs,
  partial: 'start' | 'end',
  info?: { from?: Dayjs },
) => unknown;

type SingleDisabledTimeFn = React.ComponentProps<
  typeof DatePicker
>['disabledTime'];

type SingleOnPanelChange = NonNullable<
  React.ComponentProps<typeof DatePicker>['onPanelChange']
>;

type SingleOnPickerValueChange = NonNullable<
  React.ComponentProps<typeof DatePicker>['onPickerValueChange']
>;

type DatePickerPanelMode = Parameters<SingleOnPanelChange>[1];

type DisabledTimesConfig = {
  disabledHours?: () => number[];
  disabledMinutes?: (hour: number) => number[];
  disabledSeconds?: (hour: number, minute: number) => number[];
  disabledMilliseconds?: (
    hour: number,
    minute: number,
    second: number,
  ) => number[];
};

const isTimeValueDisabled = (
  date: Dayjs,
  disabledTimes?: DisabledTimesConfig | null,
): boolean => {
  if (!disabledTimes) return false;
  const hour = date.hour();
  const minute = date.minute();
  const second = date.second();
  const millisecond = date.millisecond();
  if (disabledTimes.disabledHours?.().includes(hour)) return true;
  if (disabledTimes.disabledMinutes?.(hour).includes(minute)) return true;
  if (disabledTimes.disabledSeconds?.(hour, minute).includes(second)) {
    return true;
  }
  if (
    disabledTimes
      .disabledMilliseconds?.(hour, minute, second)
      .includes(millisecond)
  ) {
    return true;
  }
  return false;
};

const adaptDisabledTime = (
  userDisabledTime: unknown,
  partial: 'start' | 'end',
  otherDay: Dayjs | null,
): SingleDisabledTimeFn => {
  if (typeof userDisabledTime !== 'function') return undefined;
  const fn = userDisabledTime as RangeDisabledTimeFn;
  return ((date: Dayjs) =>
    fn(date, partial, {
      from: otherDay ?? undefined,
    })) as SingleDisabledTimeFn;
};

type RangeCellRenderFn = (
  current: unknown,
  info: Record<string, unknown>,
) => React.ReactNode;

const adaptCellRender = (
  userCellRender: unknown,
  range: 'start' | 'end',
): RangeCellRenderFn | undefined => {
  if (typeof userCellRender !== 'function') return undefined;
  const fn = userCellRender as RangeCellRenderFn;
  return (current, info) => fn(current, { ...info, range });
};

export type BuiltinRangeFieldsProps = {
  field: FieldMeta;
  rangeType: BuiltinRangeType;
  rangeDraft: [unknown, unknown];
  rangeDraftRef: React.MutableRefObject<[unknown, unknown]>;
  updateRangeDraft: (next: [unknown, unknown]) => void;
  onConfirm: () => void;
  interactiveDisabled: boolean;
  compactFilterClassName: string;
  hashId: string;
  intl: IntlType;
  antdLocale?: ConfigProviderProps['locale'];
  /** 最近一次确认被拒绝的端点及其当时的草稿，用于标红与提示 */
  rejectedEmptySides?: RejectedEmptySides | null;
  /** 当前编辑会话号，只有同一会话的拒绝记录才标红与提示 */
  rangeEditSession: number;
};

export const BuiltinRangeFields: React.FC<BuiltinRangeFieldsProps> = ({
  field,
  rangeType,
  rangeDraft,
  rangeDraftRef,
  updateRangeDraft,
  onConfirm,
  interactiveDisabled,
  compactFilterClassName,
  hashId,
  intl,
  antdLocale,
  rejectedEmptySides = null,
  rangeEditSession,
}) => {
  const fieldProps = getFieldProps(field.element) ?? {};
  const effectiveRangeType = resolveEffectiveRangeType(rangeType, fieldProps);
  const antdPickerLocale = antdLocale?.DatePicker?.lang?.locale;
  const defaultPanelMode: DatePickerPanelMode =
    effectiveRangeType === 'digitRange'
      ? 'date'
      : effectiveRangeType === 'timeRange'
        ? 'time'
        : (dateRangePickerMode[effectiveRangeType] ?? 'date');
  const startControlledMode = resolveSideTuple<DatePickerPanelMode>(
    fieldProps.mode,
    0,
  );
  const endControlledMode = resolveSideTuple<DatePickerPanelMode>(
    fieldProps.mode,
    1,
  );
  const panelModesRef = React.useRef<
    [DatePickerPanelMode, DatePickerPanelMode]
  >([
    startControlledMode ?? defaultPanelMode,
    endControlledMode ?? defaultPanelMode,
  ]);
  const pickerValuesRef = React.useRef<[Dayjs | undefined, Dayjs | undefined]>([
    undefined,
    undefined,
  ]);
  const prevFieldMetaRef = React.useRef(
    `${field.key}:${effectiveRangeType}:${defaultPanelMode}`,
  );
  // 本次编辑中用户激活（聚焦 / 打开）过的端点顺序。RangePicker 契约里
  // disabledDate / disabledTime 的 info.from 是「本次选择中先激活的那一端的值」，
  // 刚打开面板、尚未操作任何一端时为 undefined，而不是另一端的既有值
  const [activatedSides, setActivatedSides] = React.useState<RangeSide[]>([]);
  const currentFieldMeta = `${field.key}:${effectiveRangeType}:${defaultPanelMode}`;
  if (prevFieldMetaRef.current !== currentFieldMeta) {
    prevFieldMetaRef.current = currentFieldMeta;
    panelModesRef.current = [
      startControlledMode ?? defaultPanelMode,
      endControlledMode ?? defaultPanelMode,
    ];
    pickerValuesRef.current = [undefined, undefined];
  }
  const [startDisabled, endDisabled] = resolveRangeDisabled(
    fieldProps.disabled,
    interactiveDisabled,
  );
  // 未配置 allowEmpty 时保持单边范围可用；显式为 false 的端点不提供清除按钮
  //（忽略调用方的 allowClear），其余情况沿用调用方配置
  const allowEmptySides = resolveRangeAllowEmpty(fieldProps.allowEmpty);
  const startClearable = allowEmptySides ? allowEmptySides[0] : true;
  const endClearable = allowEmptySides ? allowEmptySides[1] : true;
  const startAllowClear = startClearable
    ? (fieldProps.allowClear as boolean | undefined)
    : false;
  const endAllowClear = endClearable
    ? (fieldProps.allowClear as boolean | undefined)
    : false;
  // 确认被拒绝的端点由容器记录（confirmRange 校验），这里只负责标红与提示。
  // 只认当前编辑会话的记录：面板每次打开都是新实例，上一个会话的拒绝不跟过来；
  // 用户改动了被拒绝的端点后，即使新值仍为空也不再标红。
  // 草稿变成双空（重置，或把另一端也清掉）后不再违规，提示随之消失：
  // 这里复用确认时的同一个判定，显示与校验不会走样
  const violating = getForbiddenEmptySides(rangeDraft, fieldProps.allowEmpty);
  const rejected =
    violating && rejectedEmptySides?.session === rangeEditSession
      ? rejectedEmptySides
      : null;
  const [startDraftKey, endDraftKey] = getRejectedDraftKeys(rangeDraft);
  const startRejected =
    !!rejected?.sides[0] && startDraftKey === rejected.draftKeys[0];
  const endRejected =
    !!rejected?.sides[1] && endDraftKey === rejected.draftKeys[1];
  // RangePicker 是单个控件，其 className / style 落在两端点的容器上，id 分到两端输入框
  const wrapperClassName = fieldProps.className as string | undefined;
  const wrapperStyle = fieldProps.style as React.CSSProperties | undefined;
  const startId = resolveSideId(fieldProps.id, 0);
  const endId = resolveSideId(fieldProps.id, 1);
  const [startLabel, endLabel] = resolveRangeLabels(
    effectiveRangeType,
    intl,
    antdLocale,
  );
  const rawPlaceholder = fieldProps.placeholder;
  const startPlaceholder = Array.isArray(rawPlaceholder)
    ? (rawPlaceholder[0] as string | undefined)
    : typeof rawPlaceholder === 'string'
      ? rawPlaceholder
      : startLabel;
  const endPlaceholder = Array.isArray(rawPlaceholder)
    ? (rawPlaceholder[1] as string | undefined)
    : typeof rawPlaceholder === 'string'
      ? rawPlaceholder
      : endLabel;
  const lockedOrderInvalid = isLockedRangeDraftReversed(
    field,
    rangeDraft,
    interactiveDisabled,
    antdPickerLocale,
  );
  const isZh = intl.locale.toLowerCase().startsWith('zh');
  const missingLabels = [
    startRejected && startLabel,
    endRejected && endLabel,
  ].filter(Boolean) as string[];
  const rangeErrorNode = lockedOrderInvalid ? (
    <div
      role="alert"
      className={clsx(`${compactFilterClassName}-range-error`, hashId)}
      data-testid="compact-filter-range-error"
    >
      {isZh
        ? `${endLabel}不能早于${startLabel}`
        : `${endLabel} cannot be earlier than ${startLabel}`}
    </div>
  ) : missingLabels.length ? (
    <div
      role="alert"
      className={clsx(`${compactFilterClassName}-range-error`, hashId)}
      data-testid="compact-filter-range-error"
    >
      {isZh
        ? `${missingLabels.join('、')}不能为空`
        : `${missingLabels.join(' and ')} cannot be empty`}
    </div>
  ) : null;
  const inheritedStatus = fieldProps.status as
    React.ComponentProps<typeof InputNumber>['status'] | undefined;
  const startStatus =
    (lockedOrderInvalid && !startDisabled) || startRejected
      ? 'error'
      : inheritedStatus;
  const endStatus =
    (lockedOrderInvalid && !endDisabled) || endRejected
      ? 'error'
      : inheritedStatus;

  if (effectiveRangeType === 'digitRange') {
    const numberProps = omit(fieldProps, [
      'value',
      'defaultValue',
      'onChange',
      'placeholder',
      'style',
      'className',
      'id',
      'disabled',
      'separator',
      'separatorWidth',
    ]);
    // 字段自身配置的 onPressEnter 仍需通知（与原生范围控件一致），再执行确认
    const userPressEnter = fieldProps.onPressEnter as
      ((event: React.KeyboardEvent<HTMLInputElement>) => void) | undefined;
    const handleEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      event.stopPropagation();
      userPressEnter?.(event);
      onConfirm();
    };
    return (
      <div
        className={clsx(
          `${compactFilterClassName}-range-fields`,
          wrapperClassName,
          hashId,
        )}
        style={wrapperStyle}
        data-testid="compact-filter-range-fields"
      >
        <div className={clsx(`${compactFilterClassName}-range-field`, hashId)}>
          <div
            className={clsx(`${compactFilterClassName}-range-label`, hashId)}
          >
            {startLabel}
          </div>
          <InputNumber
            {...(numberProps as React.ComponentProps<typeof InputNumber>)}
            className={clsx(`${compactFilterClassName}-range-control`, hashId)}
            disabled={startDisabled}
            status={startStatus}
            id={startId}
            aria-label={startLabel}
            placeholder={startPlaceholder}
            value={rangeDraft[0] as string | number | null | undefined}
            onChange={(value) =>
              updateRangeDraft([
                value === null ? undefined : value,
                rangeDraftRef.current[1],
              ])
            }
            onPressEnter={handleEnter}
          />
        </div>
        <div className={clsx(`${compactFilterClassName}-range-field`, hashId)}>
          <div
            className={clsx(`${compactFilterClassName}-range-label`, hashId)}
          >
            {endLabel}
          </div>
          <InputNumber
            {...(numberProps as React.ComponentProps<typeof InputNumber>)}
            className={clsx(`${compactFilterClassName}-range-control`, hashId)}
            disabled={endDisabled}
            status={endStatus}
            id={endId}
            aria-label={endLabel}
            placeholder={endPlaceholder}
            value={rangeDraft[1] as string | number | null | undefined}
            onChange={(value) =>
              updateRangeDraft([
                rangeDraftRef.current[0],
                value === null ? undefined : value,
              ])
            }
            onPressEnter={handleEnter}
          />
        </div>
        {rangeErrorNode}
      </div>
    );
  }

  const startDay = (rangeDraft[0] as Dayjs | null | undefined) ?? null;
  const endDay = (rangeDraft[1] as Dayjs | null | undefined) ?? null;
  const markActivated = (side: RangeSide) =>
    setActivatedSides((prev) => (prev.includes(side) ? prev : [...prev, side]));
  // 先激活且当前有值的一端作为另一端的 from（与 rc-picker getFromDate 一致）
  const firstActivatedSide = activatedSides.find((side) =>
    side === 'start' ? startDay : endDay,
  );
  const startFrom = firstActivatedSide === 'end' ? endDay : null;
  const endFrom = firstActivatedSide === 'start' ? startDay : null;
  const userOnFocus = fieldProps.onFocus as
    ((event: React.FocusEvent<HTMLElement>) => void) | undefined;
  const userOnOpenChange = fieldProps.onOpenChange as
    ((open: boolean) => void) | undefined;
  const handleStartFocus = (event: React.FocusEvent<HTMLElement>) => {
    markActivated('start');
    userOnFocus?.(event);
  };
  const handleEndFocus = (event: React.FocusEvent<HTMLElement>) => {
    markActivated('end');
    userOnFocus?.(event);
  };
  const handleStartOpenChange = (open: boolean) => {
    if (open) markActivated('start');
    userOnOpenChange?.(open);
  };
  const handleEndOpenChange = (open: boolean) => {
    if (open) markActivated('end');
    userOnOpenChange?.(open);
  };
  const sharedPickerProps = omit(fieldProps, [
    'value',
    'defaultValue',
    'onChange',
    'placeholder',
    'allowEmpty',
    'separator',
    'style',
    'className',
    'id',
    'disabled',
    'disabledDate',
    'disabledTime',
    'presets',
    'ranges',
    'onCalendarChange',
    'onPanelChange',
    'onOk',
    'open',
    'defaultOpen',
    'order',
    'picker',
    'mode',
    'showTime',
    'defaultPickerValue',
    'pickerValue',
    'onPickerValueChange',
    'defaultOpenValue',
    'cellRender',
  ]);
  const startCellRender = adaptCellRender(fieldProps.cellRender, 'start');
  const endCellRender = adaptCellRender(fieldProps.cellRender, 'end');
  const startDefaultPickerValue =
    resolveSideTuple<Dayjs>(fieldProps.defaultPickerValue, 0) ??
    (!startDay && endDay ? endDay : undefined);
  const endDefaultPickerValue =
    resolveSideTuple<Dayjs>(fieldProps.defaultPickerValue, 1) ??
    (!endDay && startDay ? startDay : undefined);
  const startPickerValue = resolveSideTuple<Dayjs>(fieldProps.pickerValue, 0);
  const endPickerValue = resolveSideTuple<Dayjs>(fieldProps.pickerValue, 1);
  // 事件执行时实时读取另一端点模式，避免子控件切换模式未触发父组件重渲染时读到旧快照
  const getStartMode = (): DatePickerPanelMode =>
    startControlledMode ?? panelModesRef.current[0];
  const getEndMode = (): DatePickerPanelMode =>
    endControlledMode ?? panelModesRef.current[1];
  const userOnPanelChange = fieldProps.onPanelChange as
    | ((
        values: [Dayjs | null, Dayjs | null],
        modes: [DatePickerPanelMode, DatePickerPanelMode],
      ) => void)
    | undefined;
  const userOnPickerValueChange = fieldProps.onPickerValueChange as
    | ((
        dates: [Dayjs, Dayjs],
        info: {
          source: 'reset' | 'panel';
          range?: 'start' | 'end';
          mode: [DatePickerPanelMode, DatePickerPanelMode];
        },
      ) => void)
    | undefined;
  // 只要外部监听了 onPanelChange 或 onPickerValueChange 任一回调，
  // 两侧面板模式与浏览日期均同步追踪，避免只传其中一个回调时另一侧快照陈旧。
  const trackPanelAndPickerState =
    typeof userOnPanelChange === 'function' ||
    typeof userOnPickerValueChange === 'function';
  const handleStartPanelChange: SingleOnPanelChange | undefined =
    trackPanelAndPickerState
      ? (value, mode) => {
          const nextModes: [DatePickerPanelMode, DatePickerPanelMode] = [
            mode,
            getEndMode(),
          ];
          panelModesRef.current = nextModes;
          if (value) {
            pickerValuesRef.current = [value, pickerValuesRef.current[1]];
          }
          userOnPanelChange?.(
            [
              value,
              endPickerValue ?? pickerValuesRef.current[1] ?? endDay ?? null,
            ],
            nextModes,
          );
        }
      : undefined;
  const handleEndPanelChange: SingleOnPanelChange | undefined =
    trackPanelAndPickerState
      ? (value, mode) => {
          const nextModes: [DatePickerPanelMode, DatePickerPanelMode] = [
            getStartMode(),
            mode,
          ];
          panelModesRef.current = nextModes;
          if (value) {
            pickerValuesRef.current = [pickerValuesRef.current[0], value];
          }
          userOnPanelChange?.(
            [
              startPickerValue ??
                pickerValuesRef.current[0] ??
                startDay ??
                null,
              value,
            ],
            nextModes,
          );
        }
      : undefined;
  const handleStartPickerValueChange: SingleOnPickerValueChange | undefined =
    trackPanelAndPickerState
      ? (value, info) => {
          const nextModes: [DatePickerPanelMode, DatePickerPanelMode] = [
            info.mode,
            getEndMode(),
          ];
          const otherDate =
            endPickerValue ??
            pickerValuesRef.current[1] ??
            endDefaultPickerValue ??
            endDay ??
            value;
          panelModesRef.current = nextModes;
          pickerValuesRef.current = [value, pickerValuesRef.current[1]];
          userOnPickerValueChange?.([value, otherDate], {
            source: info.source,
            range: 'start',
            mode: nextModes,
          });
        }
      : undefined;
  const handleEndPickerValueChange: SingleOnPickerValueChange | undefined =
    trackPanelAndPickerState
      ? (value, info) => {
          const nextModes: [DatePickerPanelMode, DatePickerPanelMode] = [
            getStartMode(),
            info.mode,
          ];
          const otherDate =
            startPickerValue ??
            pickerValuesRef.current[0] ??
            startDefaultPickerValue ??
            startDay ??
            value;
          panelModesRef.current = nextModes;
          pickerValuesRef.current = [pickerValuesRef.current[0], value];
          userOnPickerValueChange?.([otherDate, value], {
            source: info.source,
            range: 'end',
            mode: nextModes,
          });
        }
      : undefined;
  const userOnCalendarChange = fieldProps.onCalendarChange as
    | ((
        dates: [Dayjs | null, Dayjs | null],
        dateStrings: [string, string],
        info: { range: 'start' | 'end' },
      ) => void)
    | undefined;
  const formatRangeEndpoint = (day: Dayjs | null): string =>
    day && typeof day.format === 'function'
      ? formatDateLike(field.element, day, effectiveRangeType)
      : '';
  const notifyCalendarChange = (
    nextPair: [Dayjs | null, Dayjs | null],
    range: 'start' | 'end',
    overrideText?: string,
  ) => {
    if (typeof userOnCalendarChange !== 'function') return;
    const startText =
      range === 'start' && overrideText !== undefined
        ? overrideText
        : formatRangeEndpoint(nextPair[0]);
    const endText =
      range === 'end' && overrideText !== undefined
        ? overrideText
        : formatRangeEndpoint(nextPair[1]);
    userOnCalendarChange(nextPair, [startText, endText], { range });
  };
  const handleStartChange = (
    value: Dayjs | null,
    dateString?: string | null,
  ) => {
    const nextStart = value ?? null;
    const currentEnd =
      (rangeDraftRef.current[1] as Dayjs | null | undefined) ?? null;
    const nextPair: [Dayjs | null, Dayjs | null] = [nextStart, currentEnd];
    updateRangeDraft(nextPair);
    notifyCalendarChange(
      nextPair,
      'start',
      typeof dateString === 'string' ? dateString : undefined,
    );
  };
  const handleEndChange = (value: Dayjs | null, dateString?: string | null) => {
    const currentStart =
      (rangeDraftRef.current[0] as Dayjs | null | undefined) ?? null;
    const nextEnd = value ?? null;
    const nextPair: [Dayjs | null, Dayjs | null] = [currentStart, nextEnd];
    updateRangeDraft(nextPair);
    notifyCalendarChange(
      nextPair,
      'end',
      typeof dateString === 'string' ? dateString : undefined,
    );
  };
  const unit =
    effectiveRangeType === 'timeRange'
      ? undefined
      : dateRangeUnit[effectiveRangeType];
  const pickerMode =
    effectiveRangeType === 'timeRange'
      ? undefined
      : dateRangePickerMode[effectiveRangeType];
  const enforceOrder = fieldProps.order !== false;
  const rawShowTime =
    effectiveRangeType === 'timeRange'
      ? false
      : hasRangeShowTime(rangeType, fieldProps)
        ? effectiveRangeType === 'dateTimeRange'
          ? (fieldProps.showTime ?? true)
          : fieldProps.showTime
        : false;
  const userDisabledDate = fieldProps.disabledDate as
    ((date: Dayjs, info?: Record<string, unknown>) => boolean) | undefined;
  const isPresetEndpointInvalid = (
    date: Dayjs | null,
    side: 'start' | 'end',
    otherDate: Dayjs | null,
  ): boolean => {
    if (!date) return false;
    if (!date.isValid()) return true;
    const pickerType =
      effectiveRangeType === 'timeRange' ? 'time' : (pickerMode ?? 'date');
    if (
      effectiveRangeType !== 'timeRange' &&
      typeof userDisabledDate === 'function' &&
      userDisabledDate(date, {
        type: pickerType,
        from: otherDate ?? undefined,
      })
    ) {
      return true;
    }
    if (effectiveRangeType === 'timeRange' || Boolean(rawShowTime)) {
      const showTimeObj =
        rawShowTime && typeof rawShowTime === 'object'
          ? (rawShowTime as Record<string, unknown>)
          : undefined;
      const disabledTimeFn =
        typeof fieldProps.disabledTime === 'function'
          ? fieldProps.disabledTime
          : typeof showTimeObj?.disabledTime === 'function'
            ? showTimeObj.disabledTime
            : undefined;
      const resolvedTimes =
        typeof disabledTimeFn === 'function'
          ? ((disabledTimeFn as RangeDisabledTimeFn)(date, side, {
              from: otherDate ?? undefined,
            }) as DisabledTimesConfig | undefined)
          : undefined;
      const mergedTimes: DisabledTimesConfig = {
        disabledHours:
          resolvedTimes?.disabledHours ??
          (showTimeObj?.disabledHours as DisabledTimesConfig['disabledHours']),
        disabledMinutes:
          resolvedTimes?.disabledMinutes ??
          (showTimeObj?.disabledMinutes as DisabledTimesConfig['disabledMinutes']),
        disabledSeconds:
          resolvedTimes?.disabledSeconds ??
          (showTimeObj?.disabledSeconds as DisabledTimesConfig['disabledSeconds']),
        disabledMilliseconds: resolvedTimes?.disabledMilliseconds,
      };
      if (isTimeValueDisabled(date, mergedTimes)) return true;
    }
    return false;
  };
  // presets 优先；未配置时兼容旧版 ranges（标签到取值的映射），
  // 与 RangePicker 的处理一致，由单端点控件上方的预设条统一渲染
  const rawPresets = fieldProps.presets ?? fieldProps.ranges;
  const presets = Array.isArray(rawPresets)
    ? rawPresets.filter(
        (item): item is { label: React.ReactNode; value: unknown } =>
          Boolean(item) &&
          typeof item === 'object' &&
          'label' in item &&
          'value' in item,
      )
    : rawPresets && typeof rawPresets === 'object'
      ? Object.entries(rawPresets as Record<string, unknown>).map(
          ([label, value]) => ({ label, value }),
        )
      : [];
  const presetsDisabled = interactiveDisabled || (startDisabled && endDisabled);
  const presetStrip = presets.length ? (
    <div
      className={clsx(`${compactFilterClassName}-range-presets`, hashId)}
      data-testid="compact-filter-range-presets"
    >
      {presets.map((preset, index) => (
        <button
          key={
            typeof preset.label === 'string' || typeof preset.label === 'number'
              ? `${preset.label}-${index}`
              : index
          }
          type="button"
          className={clsx(`${compactFilterClassName}-range-preset`, hashId)}
          disabled={presetsDisabled}
          onClick={() => {
            if (presetsDisabled) return;
            const resolved =
              typeof preset.value === 'function'
                ? (preset.value as () => unknown)()
                : preset.value;
            const [parsedStart, parsedEnd] = toRangeDraft(
              field,
              resolved,
              antdPickerLocale,
            ) as [Dayjs | null, Dayjs | null];
            const currentStart =
              (rangeDraftRef.current[0] as Dayjs | null | undefined) ?? null;
            const currentEnd =
              (rangeDraftRef.current[1] as Dayjs | null | undefined) ?? null;
            const nextStart = startDisabled ? currentStart : parsedStart;
            const nextEnd = endDisabled ? currentEnd : parsedEnd;
            if (
              (!startDisabled &&
                isPresetEndpointInvalid(nextStart, 'start', nextEnd)) ||
              (!endDisabled &&
                isPresetEndpointInvalid(nextEnd, 'end', nextStart))
            ) {
              return;
            }
            if (
              isLockedRangeDraftReversed(
                field,
                [nextStart, nextEnd],
                interactiveDisabled,
                antdPickerLocale,
              )
            ) {
              return;
            }
            const nextPair: [Dayjs | null, Dayjs | null] = [nextStart, nextEnd];
            updateRangeDraft(nextPair);
            notifyCalendarChange(
              nextPair,
              startDisabled && !endDisabled ? 'end' : 'start',
            );
          }}
        >
          {preset.label}
        </button>
      ))}
    </div>
  ) : null;

  if (effectiveRangeType === 'timeRange') {
    return (
      <div
        className={clsx(
          `${compactFilterClassName}-range-fields`,
          wrapperClassName,
          hashId,
        )}
        style={wrapperStyle}
        data-testid="compact-filter-range-fields"
      >
        {presetStrip}
        <div className={clsx(`${compactFilterClassName}-range-field`, hashId)}>
          <div
            className={clsx(`${compactFilterClassName}-range-label`, hashId)}
          >
            {startLabel}
          </div>
          <TimePicker
            {...(sharedPickerProps as React.ComponentProps<typeof TimePicker>)}
            className={clsx(`${compactFilterClassName}-range-control`, hashId)}
            id={startId}
            disabled={startDisabled}
            status={startStatus}
            aria-label={startLabel}
            placeholder={startPlaceholder}
            allowClear={startAllowClear}
            value={startDay}
            defaultPickerValue={startDefaultPickerValue}
            pickerValue={startPickerValue}
            defaultOpenValue={resolveSideTuple<Dayjs>(
              fieldProps.defaultOpenValue,
              0,
            )}
            onPanelChange={handleStartPanelChange}
            onPickerValueChange={handleStartPickerValueChange}
            onFocus={handleStartFocus}
            onOpenChange={handleStartOpenChange}
            disabledTime={
              adaptDisabledTime(
                fieldProps.disabledTime,
                'start',
                startFrom,
              ) as React.ComponentProps<typeof TimePicker>['disabledTime']
            }
            cellRender={
              startCellRender as React.ComponentProps<
                typeof TimePicker
              >['cellRender']
            }
            onChange={(value, dateString) =>
              handleStartChange(
                value,
                typeof dateString === 'string' ? dateString : null,
              )
            }
          />
        </div>
        <div className={clsx(`${compactFilterClassName}-range-field`, hashId)}>
          <div
            className={clsx(`${compactFilterClassName}-range-label`, hashId)}
          >
            {endLabel}
          </div>
          <TimePicker
            {...(sharedPickerProps as React.ComponentProps<typeof TimePicker>)}
            className={clsx(`${compactFilterClassName}-range-control`, hashId)}
            id={endId}
            disabled={endDisabled}
            status={endStatus}
            aria-label={endLabel}
            placeholder={endPlaceholder}
            allowClear={endAllowClear}
            value={endDay}
            defaultPickerValue={endDefaultPickerValue}
            pickerValue={endPickerValue}
            defaultOpenValue={resolveSideTuple<Dayjs>(
              fieldProps.defaultOpenValue,
              1,
            )}
            onPanelChange={handleEndPanelChange}
            onPickerValueChange={handleEndPickerValueChange}
            onFocus={handleEndFocus}
            onOpenChange={handleEndOpenChange}
            disabledTime={
              adaptDisabledTime(
                fieldProps.disabledTime,
                'end',
                endFrom,
              ) as React.ComponentProps<typeof TimePicker>['disabledTime']
            }
            cellRender={
              endCellRender as React.ComponentProps<
                typeof TimePicker
              >['cellRender']
            }
            onChange={(value, dateString) =>
              handleEndChange(
                value,
                typeof dateString === 'string' ? dateString : null,
              )
            }
          />
        </div>
        {rangeErrorNode}
      </div>
    );
  }

  return (
    <div
      className={clsx(
        `${compactFilterClassName}-range-fields`,
        wrapperClassName,
        hashId,
      )}
      style={wrapperStyle}
      data-testid="compact-filter-range-fields"
    >
      {presetStrip}
      <div className={clsx(`${compactFilterClassName}-range-field`, hashId)}>
        <div className={clsx(`${compactFilterClassName}-range-label`, hashId)}>
          {startLabel}
        </div>
        <DatePicker
          {...(sharedPickerProps as React.ComponentProps<typeof DatePicker>)}
          picker={pickerMode}
          mode={startControlledMode}
          showTime={resolveSideShowTime(rawShowTime, 0)}
          className={clsx(`${compactFilterClassName}-range-control`, hashId)}
          id={startId}
          disabled={startDisabled}
          status={startStatus}
          aria-label={startLabel}
          placeholder={startPlaceholder}
          allowClear={startAllowClear}
          value={startDay}
          defaultPickerValue={startDefaultPickerValue}
          defaultOpenValue={resolveSideTuple<Dayjs>(
            fieldProps.defaultOpenValue,
            0,
          )}
          pickerValue={startPickerValue}
          onPanelChange={handleStartPanelChange}
          onPickerValueChange={handleStartPickerValueChange}
          onFocus={handleStartFocus}
          onOpenChange={handleStartOpenChange}
          disabledTime={adaptDisabledTime(
            fieldProps.disabledTime,
            'start',
            startFrom,
          )}
          cellRender={
            startCellRender as React.ComponentProps<
              typeof DatePicker
            >['cellRender']
          }
          disabledDate={(current, info) =>
            Boolean(
              userDisabledDate?.(current, {
                ...(info as Record<string, unknown> | undefined),
                from: startFrom ?? undefined,
              }),
            ) ||
            (enforceOrder && endDay && unit
              ? compareDateByUnit(current, endDay, unit, antdPickerLocale) > 0
              : false)
          }
          onChange={(value, dateString) =>
            handleStartChange(
              (value as Dayjs | null) ?? null,
              typeof dateString === 'string' ? dateString : null,
            )
          }
        />
      </div>
      <div className={clsx(`${compactFilterClassName}-range-field`, hashId)}>
        <div className={clsx(`${compactFilterClassName}-range-label`, hashId)}>
          {endLabel}
        </div>
        <DatePicker
          {...(sharedPickerProps as React.ComponentProps<typeof DatePicker>)}
          picker={pickerMode}
          mode={endControlledMode}
          showTime={resolveSideShowTime(rawShowTime, 1)}
          className={clsx(`${compactFilterClassName}-range-control`, hashId)}
          id={endId}
          disabled={endDisabled}
          status={endStatus}
          aria-label={endLabel}
          placeholder={endPlaceholder}
          allowClear={endAllowClear}
          value={endDay}
          defaultPickerValue={endDefaultPickerValue}
          defaultOpenValue={resolveSideTuple<Dayjs>(
            fieldProps.defaultOpenValue,
            1,
          )}
          pickerValue={endPickerValue}
          onPanelChange={handleEndPanelChange}
          onPickerValueChange={handleEndPickerValueChange}
          onFocus={handleEndFocus}
          onOpenChange={handleEndOpenChange}
          disabledTime={adaptDisabledTime(
            fieldProps.disabledTime,
            'end',
            endFrom,
          )}
          cellRender={
            endCellRender as React.ComponentProps<
              typeof DatePicker
            >['cellRender']
          }
          disabledDate={(current, info) =>
            Boolean(
              userDisabledDate?.(current, {
                ...(info as Record<string, unknown> | undefined),
                from: endFrom ?? undefined,
              }),
            ) ||
            (enforceOrder && startDay && unit
              ? compareDateByUnit(current, startDay, unit, antdPickerLocale) < 0
              : false)
          }
          onChange={(value, dateString) =>
            handleEndChange(
              (value as Dayjs | null) ?? null,
              typeof dateString === 'string' ? dateString : null,
            )
          }
        />
      </div>
      {rangeErrorNode}
    </div>
  );
};
