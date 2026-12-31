import dayjs from 'dayjs';
import advancedFormat from 'dayjs/plugin/advancedFormat';
import isoWeek from 'dayjs/plugin/isoWeek';
import quarterOfYear from 'dayjs/plugin/quarterOfYear';
import { isNil } from 'es-toolkit/predicate';
import type { InternalNamePath, NamePath } from '../antdTypes';
import { normalizeSerializedDayjsLike } from '../parseValueToMoment';
import type { ProFieldValueType } from '../typing';

dayjs.extend(isoWeek);
dayjs.extend(advancedFormat);
dayjs.extend(quarterOfYear);

type DateFormatter =
  | (string & {})
  | 'number'
  | 'string'
  | ((value: dayjs.Dayjs, valueType: string) => string | number)
  | false;

/** 周字段：表单提交转字符串用 ISO 周 `GGGG-[W]WW`；选择器/只读展示用 `gggg-wo`（与 rc-picker 一致） */
export const dateFormatterMap = {
  time: 'HH:mm:ss',
  timeRange: 'HH:mm:ss',
  date: 'YYYY-MM-DD',
  dateWeek: 'GGGG-[W]WW',
  dateWeekRange: 'GGGG-[W]WW',
  dateMonth: 'YYYY-MM',
  dateQuarter: 'YYYY-[Q]Q',
  dateYear: 'YYYY',
  dateRange: 'YYYY-MM-DD',
  dateTime: 'YYYY-MM-DD HH:mm:ss',
  dateTimeRange: 'YYYY-MM-DD HH:mm:ss',
};

/**
 * LightFilter 收起态日期范围展示。`dateWeekRange` 在 map 中为 ISO 周（提交用），标签需与周选择器展示一致。
 */
export function getLightFilterRangeDisplayFormat(
  valueType: string | undefined,
): string {
  if (valueType && valueType in dateFormatterMap) {
    return dateFormatterMap[valueType as keyof typeof dateFormatterMap];
  }
  return 'YYYY-MM-DD';
}

/**
 * 判断是不是一个 object
 * @param  {unknown} o
 * @returns boolean
 */
function isObject(o: unknown): boolean {
  return Object.prototype.toString.call(o) === '[object Object]';
}
/**
 * 判断是否是一个简单的普通对象
 * @param  {unknown} o
 * @returns boolean
 */
export function isPlainObject(o: unknown): o is Record<string, unknown> {
  if (!isObject(o)) return false;

  const proto = Object.getPrototypeOf(o);
  return (
    proto === null ||
    proto === Object.prototype ||
    Object.getPrototypeOf(proto) === null
  );
}

/**
 *  一个比较hack的moment判断工具
 * @param  {unknown} value
 * @returns boolean
 */
const isMoment = (value: unknown): value is dayjs.Dayjs =>
  !!(value as { _isAMomentObject?: boolean } | null)?._isAMomentObject;

/**
 * 根据不同的格式转化 dayjs
 * @param  {dayjs.Dayjs} value
 * @param  {string|((value:dayjs.Dayjs} dateFormatter
 * @param  {string} valueType
 */
export const convertMoment = (
  value: unknown,
  dateFormatter: DateFormatter,
  valueType: string,
) => {
  if (!dateFormatter) {
    return value;
  }

  let target: unknown = value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    target = dayjs(value);
  }

  if (dayjs.isDayjs(target) || isMoment(target)) {
    if (typeof target.format !== 'function') {
      return value;
    }
    if (dateFormatter === 'number') {
      return target.valueOf();
    }
    if (dateFormatter === 'string') {
      return target.format(
        dateFormatterMap[valueType as 'date'] || 'YYYY-MM-DD HH:mm:ss',
      );
    }
    if (typeof dateFormatter === 'string' && dateFormatter !== 'string') {
      return target.format(dateFormatter);
    }
    if (typeof dateFormatter === 'function') {
      return dateFormatter(target, valueType);
    }
  }
  return value;
};

/**
 * transform 配置树（嵌套对象结构，namePathSet 生成）。
 * 用于判断某个字段是否配置了 transform。
 */
export type TransformMapType = Record<string, unknown>;

const setOwnProperty = (
  target: Record<string, unknown>,
  key: string,
  val: unknown,
): void => {
  Object.defineProperty(target, key, {
    value: val,
    writable: true,
    enumerable: true,
    configurable: true,
  });
};

const getNestedMeta = (map: unknown, path: InternalNamePath): unknown => {
  let cursor: unknown = map;
  for (const segment of path) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = Object.prototype.hasOwnProperty.call(cursor, segment)
      ? (cursor as Record<string, unknown>)[segment]
      : undefined;
  }
  return cursor;
};

/**
 * 判断某个字段路径上是否配置了 transform 函数。
 *
 * transform 配置树的层级与表单 namePath 对齐，例如 `{ user: { name: fn } }`、
 * `{ items: [{ code: fn }] }`。
 *
 * @param transformMap - transform 配置树
 * @param namePath - 字段路径
 * @returns 是否配置了 transform
 */
const hasTransformAtPath = (
  transformMap: TransformMapType | undefined,
  namePath: InternalNamePath,
): boolean => {
  if (!transformMap) return false;
  return typeof getNestedMeta(transformMap, namePath) === 'function';
};

interface ValueTypeDescriptorObject {
  valueType?: ProFieldValueType;
  dateFormat?: DateFormatter;
}

type ValueTypeDescriptor = string | ValueTypeDescriptorObject;

const isValueTypeDescriptor = (meta: unknown): meta is ValueTypeDescriptor => {
  if (typeof meta === 'string') return true;
  if (!isPlainObject(meta)) return false;
  const hasValueType =
    Object.prototype.hasOwnProperty.call(meta, 'valueType') &&
    typeof meta.valueType === 'string';
  const hasDateFormat =
    Object.prototype.hasOwnProperty.call(meta, 'dateFormat') &&
    (typeof meta.dateFormat === 'string' ||
      typeof meta.dateFormat === 'function');
  return hasValueType || hasDateFormat;
};

const resolveDateFormatter = (
  valueFormatMap: ValueTypeDescriptor,
  dateFormatter: DateFormatter,
): {
  valueType: ProFieldValueType;
  currentDateFormatter: DateFormatter;
  finalDateFormatter: DateFormatter;
} => {
  let valueType: ProFieldValueType = 'text';
  let dateFormat: DateFormatter | undefined;
  if (typeof valueFormatMap === 'string') {
    valueType = valueFormatMap as ProFieldValueType;
  } else {
    if (
      Object.prototype.hasOwnProperty.call(valueFormatMap, 'valueType') &&
      typeof valueFormatMap.valueType === 'string'
    ) {
      valueType = valueFormatMap.valueType as ProFieldValueType;
    }
    if (
      Object.prototype.hasOwnProperty.call(valueFormatMap, 'dateFormat') &&
      (typeof valueFormatMap.dateFormat === 'string' ||
        typeof valueFormatMap.dateFormat === 'function')
    ) {
      dateFormat = valueFormatMap.dateFormat as DateFormatter;
    }
  }
  const currentDateFormatter = dateFormatter ?? 'string';
  let finalDateFormatter: DateFormatter;
  if (
    currentDateFormatter === 'number' ||
    currentDateFormatter === false ||
    typeof currentDateFormatter === 'function'
  ) {
    finalDateFormatter = currentDateFormatter;
  } else if (currentDateFormatter === 'string') {
    finalDateFormatter =
      dateFormat ||
      dateFormatterMap[valueType as keyof typeof dateFormatterMap];
  } else {
    // Custom format string
    finalDateFormatter = currentDateFormatter;
  }
  return { valueType, currentDateFormatter, finalDateFormatter };
};

/**
 * 这里主要是来转化一下数据 将 dayjs 转化为 string 将 all 默认删除
 * @param  {T} value
 * @param  {DateFormatter} dateFormatter
 * @param  {Record<string} valueTypeMap
 * @param omitNil
 * @param parentKey
 * @param transformMap 配置了 transform 的字段，空字符串需要保留给 transform 处理（#9780）
 */
export const conversionMomentValue = <T>(
  value: T,
  dateFormatter: DateFormatter,
  valueTypeMap: Record<
    string,
    | {
        valueType: ProFieldValueType;
        dateFormat: string;
      }
    | unknown
  >,
  omitNil?: boolean,
  parentKey?: NamePath,
  transformMap?: TransformMapType,
): T => {
  const tmpValue: Record<string, unknown> = {};
  if (typeof window === 'undefined') return value;
  // 如果 value 是 string | null | Blob类型 其中之一，直接返回
  // 形如 {key: [File, File]} 的表单字段当进行第二次递归时会导致其直接越过 typeof value !== 'object' 这一判断 https://github.com/ant-design/pro-components/issues/2071
  if (typeof value !== 'object' || isNil(value) || value instanceof Blob) {
    return value;
  }

  const convertArrayItems = (
    items: unknown[],
    arrayPath: InternalNamePath,
    fallbackValueType: ProFieldValueType,
    fallbackFormatter: DateFormatter,
    currentDateFormatter: DateFormatter,
  ): unknown[] =>
    items.map((arrayValue, index) => {
      const itemPath: InternalNamePath = [...arrayPath, `${index}`];
      const itemMeta = getNestedMeta(valueTypeMap, itemPath);
      const resolved = isValueTypeDescriptor(itemMeta)
        ? resolveDateFormatter(itemMeta, dateFormatter)
        : {
            valueType: fallbackValueType,
            currentDateFormatter,
            finalDateFormatter: fallbackFormatter,
          };
      if (Array.isArray(arrayValue)) {
        return convertArrayItems(
          arrayValue,
          itemPath,
          resolved.valueType,
          resolved.finalDateFormatter,
          resolved.currentDateFormatter,
        );
      }
      const serialized = normalizeSerializedDayjsLike(arrayValue);
      const dateLikeValue =
        serialized ??
        (dayjs.isDayjs(arrayValue) ||
        isMoment(arrayValue) ||
        arrayValue instanceof Date
          ? arrayValue
          : null);
      if (dateLikeValue) {
        // For arrays, if no format is defined and dateFormatter is 'string', use 'string' with default format
        const arrayDateFormatter =
          resolved.finalDateFormatter === undefined &&
          resolved.currentDateFormatter === 'string'
            ? 'string'
            : resolved.finalDateFormatter;
        return convertMoment(
          dateLikeValue,
          arrayDateFormatter,
          resolved.valueType,
        );
      }
      if (!isPlainObject(arrayValue)) {
        return arrayValue;
      }
      return conversionMomentValue(
        arrayValue,
        dateFormatter,
        valueTypeMap,
        omitNil,
        itemPath,
        transformMap,
      );
    });

  const hasParentKey = !isNil(parentKey) && parentKey !== '';

  if (Array.isArray(value)) {
    const basePath: InternalNamePath = hasParentKey
      ? ([parentKey].flat(1) as InternalNamePath)
      : [];
    const baseMeta = basePath.length
      ? getNestedMeta(valueTypeMap, basePath)
      : undefined;
    const { valueType, currentDateFormatter, finalDateFormatter } =
      resolveDateFormatter(
        isValueTypeDescriptor(baseMeta) ? baseMeta : 'text',
        dateFormatter,
      );
    return convertArrayItems(
      value,
      basePath,
      valueType,
      finalDateFormatter,
      currentDateFormatter,
    ) as T;
  }

  if (!isPlainObject(value)) {
    return value;
  }

  Object.keys(value as Record<string, unknown>).forEach((valueKey) => {
    const namePath: InternalNamePath = hasParentKey
      ? ([parentKey, valueKey].flat(1) as InternalNamePath)
      : [valueKey];
    const valueFormatMap = getNestedMeta(valueTypeMap, namePath) || 'text';
    const { valueType, currentDateFormatter, finalDateFormatter } =
      resolveDateFormatter(
        isValueTypeDescriptor(valueFormatMap) ? valueFormatMap : 'text',
        dateFormatter,
      );

    const itemValue = (value as Record<string, unknown>)[valueKey];
    if (isNil(itemValue) && omitNil) {
      return;
    }
    // #9780:omitNil 只过滤 Null / undefined,空字符串默认也会被过滤。
    // 但配置了 transform 的字段必须保留空字符串,否则用户无法用 transform
    // 把「清空字段」转换成 null / 业务标记值 —— 字段在到达 transform 之前就被删掉了。
    if (
      omitNil &&
      itemValue === '' &&
      !hasTransformAtPath(transformMap, namePath)
    ) {
      return;
    }

    const serializedDayjs = normalizeSerializedDayjsLike(itemValue);
    if (serializedDayjs) {
      setOwnProperty(
        tmpValue,
        valueKey,
        convertMoment(serializedDayjs, finalDateFormatter, valueType),
      );
      return;
    }

    // 处理嵌套的情况
    if (
      isPlainObject(itemValue) &&
      // 不是数组
      !Array.isArray(itemValue) &&
      // 不是 dayjs
      !dayjs.isDayjs(itemValue) &&
      // 不是 moment
      !isMoment(itemValue)
    ) {
      setOwnProperty(
        tmpValue,
        valueKey,
        conversionMomentValue(
          itemValue,
          dateFormatter,
          valueTypeMap,
          omitNil,
          namePath,
          transformMap,
        ),
      );
      return;
    }
    // 处理 FormList 的 value
    if (Array.isArray(itemValue)) {
      setOwnProperty(
        tmpValue,
        valueKey,
        convertArrayItems(
          itemValue,
          namePath,
          valueType,
          finalDateFormatter,
          currentDateFormatter,
        ),
      );
      return;
    }
    setOwnProperty(
      tmpValue,
      valueKey,
      convertMoment(itemValue, finalDateFormatter, valueType),
    );
  });

  return tmpValue as T;
};
