import React from 'react';
import { proFieldParsingValueEnumToArray } from '../../../field/internal/valueEnumToArray';
import {
  type CompactFilterFieldKind,
  isSearchSelect,
} from './compactFilterFieldComponents';

/**
 * CompactFilter 纯工具：字段收集、编辑形态判定、静态选项提取与标签文案格式化。
 * 与渲染/状态无关，便于单测与复用。
 */

export type FilterElement = React.ReactElement<{
  name?: string | number | (string | number)[];
  label?: React.ReactNode;
  title?: React.ReactNode;
  valueEnum?: unknown;
  valueType?: string;
  options?: unknown;
  mode?: string;
  initialValue?: unknown;
  fieldProps?: Record<string, unknown>;
  getFieldProps?: () => Record<string, unknown> | undefined;
  proFieldProps?: Record<string, unknown>;
  formItemProps?: Record<string, unknown>;
  normalize?: unknown;
  secondary?: boolean;
  readonly?: boolean;
  dependencies?: unknown;
  children?: React.ReactNode;
}>;

export type FieldMeta = {
  /** 字段唯一键，name 路径以 `.` 连接 */
  key: string;
  namePath: (string | number)[];
  label: React.ReactNode;
  element: FilterElement;
  /** fieldProps.disabled：不可添加，已有标签不可编辑/删除（与 LightFilter 一致） */
  disabled: boolean;
  /** 字段级 readonly 或顶层 readonly 时标签不可编辑/删除 */
  readonly: boolean;
  /** password 字段：标签文案脱敏 */
  password: boolean;
  valueType: string;
};

/** 标签的编辑形态：单选列表 / 多选复选 / 文本原地编辑 / 范围与通用控件面板 */
export type EditKind = 'single' | 'multiple' | 'text' | 'range' | 'generic';

export type FieldOption = {
  value: unknown;
  label: React.ReactNode;
  disabled?: boolean;
};

const toNamePath = (
  name: FilterElement['props']['name'],
): (string | number)[] => {
  if (name === undefined || name === null) return [];
  return Array.isArray(name) ? name : [name];
};

export const getValueByPath = (
  values: Record<string, unknown> | undefined,
  namePath: (string | number)[],
): unknown => {
  let current: unknown = values;
  for (const segment of namePath) {
    if (current === null || typeof current !== 'object') return undefined;
    current = (current as Record<string, unknown>)[segment as string];
  }
  return current;
};

export const buildNestedValue = (
  namePath: (string | number)[],
  value: unknown,
): Record<string, unknown> => {
  const root: Record<string, unknown> = {};
  let current = root;
  namePath.forEach((segment, index) => {
    if (index === namePath.length - 1) {
      current[segment as string] = value;
    } else {
      const next: Record<string, unknown> = {};
      current[segment as string] = next;
      current = next;
    }
  });
  return root;
};

export const isEmptyValue = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0);

const isDateLike = (
  value: unknown,
): value is { format: (template: string) => string; valueOf: () => number } =>
  !!value &&
  typeof value === 'object' &&
  typeof (value as { format?: unknown }).format === 'function' &&
  typeof (value as { isValid?: unknown }).isValid === 'function';

const enumText = (valueEnum: unknown, value: unknown): string | undefined => {
  if (!valueEnum) return undefined;
  const entry =
    valueEnum instanceof Map
      ? valueEnum.get(value as never)
      : typeof valueEnum === 'object'
        ? (valueEnum as Record<string, unknown>)[value as string]
        : undefined;
  if (entry === undefined || entry === null) return undefined;
  if (typeof entry === 'object') {
    const text = (entry as { text?: unknown }).text;
    return text === undefined ? undefined : String(text);
  }
  return String(entry);
};

export const getFieldProps = (
  element: FilterElement,
): Record<string, unknown> | undefined => {
  if (element.props.fieldProps) return element.props.fieldProps;
  if (element.props.getFieldProps) {
    try {
      return element.props.getFieldProps();
    } catch {
      return undefined;
    }
  }
  return undefined;
};

/**
 * 提取字段的静态选项（options / valueEnum），异步 request 选项不在此列。
 * options 含分组（options.children）或配置了 fieldNames 自定义键名时返回
 * undefined，调用方回退 generic 编辑器，避免展示假选项/错标签。
 */
export const getFieldOptions = (
  element: FilterElement,
): FieldOption[] | undefined => {
  const fieldProps = getFieldProps(element);
  const rawOptions = element.props.options ?? fieldProps?.options;
  if (Array.isArray(rawOptions) && rawOptions.length) {
    const fieldNames = fieldProps?.fieldNames as
      Record<string, string> | undefined;
    if (
      fieldNames &&
      ((fieldNames.label !== undefined && fieldNames.label !== 'label') ||
        (fieldNames.value !== undefined && fieldNames.value !== 'value') ||
        fieldNames.options !== undefined)
    ) {
      return undefined;
    }
    const hasGroup = rawOptions.some(
      (option) =>
        option &&
        typeof option === 'object' &&
        Array.isArray((option as Record<string, unknown>).options),
    );
    if (hasGroup) return undefined;
    return rawOptions.map((option) => {
      if (option && typeof option === 'object') {
        const record = option as Record<string, unknown>;
        return {
          value: record.value,
          label: (record.label ??
            record.text ??
            record.value) as React.ReactNode,
          disabled: !!record.disabled,
        };
      }
      return { value: option, label: String(option) };
    });
  }
  const { valueEnum } = element.props;
  if (
    valueEnum &&
    (valueEnum instanceof Map || typeof valueEnum === 'object')
  ) {
    const list = proFieldParsingValueEnumToArray(
      valueEnum as Parameters<typeof proFieldParsingValueEnumToArray>[0],
    );
    if (list.length) {
      return list.map((item) => ({
        value: item.value,
        label: (item.label ?? item.text ?? item.value) as React.ReactNode,
        disabled: !!item.disabled,
      }));
    }
  }
  return undefined;
};

const optionsText = (
  element: FilterElement,
  value: unknown,
): string | undefined => {
  const options = getFieldOptions(element);
  const matched = options?.find(
    (option) =>
      option.value === value || String(option.value) === String(value),
  );
  return matched ? String(matched.label) : undefined;
};

/** 各 valueType 的标签日期格式（与 conversionMomentValue 的提交格式对齐，含时间不丢失） */
const dateFormatByValueType: Record<string, string> = {
  date: 'YYYY-MM-DD',
  dateRange: 'YYYY-MM-DD',
  dateTime: 'YYYY-MM-DD HH:mm:ss',
  dateTimeRange: 'YYYY-MM-DD HH:mm:ss',
  time: 'HH:mm:ss',
  timeRange: 'HH:mm:ss',
  dateWeek: 'gggg-wo',
  dateWeekRange: 'gggg-wo',
  dateMonth: 'YYYY-MM',
  dateMonthRange: 'YYYY-MM',
  dateQuarter: 'YYYY-[Q]Q',
  dateQuarterRange: 'YYYY-[Q]Q',
  dateYear: 'YYYY',
  dateYearRange: 'YYYY',
};

export type CompactFilterFormatTexts = {
  switchOpen: string;
  switchClose: string;
};

export const isFieldDisabled = (disabled: unknown): boolean => {
  if (Array.isArray(disabled)) {
    return disabled.length > 0 && disabled.every(Boolean);
  }
  return Boolean(disabled);
};

const dateFormatByPicker: Record<string, string> = {
  date: 'YYYY-MM-DD',
  time: 'HH:mm:ss',
  week: 'gggg-wo',
  month: 'YYYY-MM',
  quarter: 'YYYY-[Q]Q',
  year: 'YYYY',
};

export const resolveDateFormat = (
  element: FilterElement,
  valueType?: string,
): string => {
  const fieldProps = getFieldProps(element);
  const format = fieldProps?.format;
  if (typeof format === 'string') return format;
  if (Array.isArray(format)) {
    const first = format.find(
      (item): item is string => typeof item === 'string',
    );
    if (first) return first;
  }
  if (
    format &&
    typeof format === 'object' &&
    !Array.isArray(format) &&
    typeof (format as { format?: unknown }).format === 'string'
  ) {
    return (format as { format: string }).format;
  }
  const type = valueType || String(element.props.valueType || '');
  const picker = fieldProps?.picker;
  if (typeof picker === 'string' && picker in dateFormatByPicker) {
    if (picker === 'date') {
      const showTime =
        type === 'dateTime' || type === 'dateTimeRange'
          ? fieldProps?.showTime !== false
          : Boolean(fieldProps?.showTime);
      return showTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
    }
    return dateFormatByPicker[picker];
  }
  if (type === 'date' || type === 'dateRange') {
    return fieldProps?.showTime ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD';
  }
  if (type === 'dateTime' || type === 'dateTimeRange') {
    return fieldProps?.showTime === false
      ? 'YYYY-MM-DD'
      : 'YYYY-MM-DD HH:mm:ss';
  }
  return dateFormatByValueType[type] || 'YYYY-MM-DD';
};

export const resolveDateParseFormats = (
  element: FilterElement,
  valueType?: string,
): string | string[] => {
  const fieldProps = getFieldProps(element);
  const format = fieldProps?.format;
  if (Array.isArray(format)) {
    const strings = format.filter(
      (item): item is string => typeof item === 'string' && item.length > 0,
    );
    if (strings.length) return strings;
  }
  return resolveDateFormat(element, valueType);
};

export const formatDateLike = (
  element: FilterElement,
  value: { format: (template: string) => string },
  valueType?: string,
): string => {
  const format = getFieldProps(element)?.format;
  if (typeof format === 'function') {
    const formatted = (format as (date: unknown) => unknown)(value);
    if (formatted !== undefined && formatted !== null) {
      return String(formatted);
    }
  }
  return value.format(resolveDateFormat(element, valueType));
};

const isPasswordField = (element: FilterElement): boolean => {
  if (String(element.props.valueType || '') === 'password') return true;
  return (
    (element.type as { compactFilterPassword?: boolean })
      ?.compactFilterPassword === true
  );
};

const formatSingleValue = (
  element: FilterElement,
  value: unknown,
  texts: CompactFilterFormatTexts,
  valueType?: string,
): string => {
  if (isEmptyValue(value)) return '';
  if (isPasswordField(element)) return '••••••';
  const fromEnum = enumText(element.props.valueEnum, value);
  if (fromEnum !== undefined) return fromEnum;
  const fromOptions = optionsText(element, value);
  if (fromOptions !== undefined) return fromOptions;
  if (isDateLike(value)) return formatDateLike(element, value, valueType);
  if (value instanceof Date) {
    // 用本地时间拼装，避免 toLocaleDateString 丢时间/格式随环境变化
    const pad = (n: number) => String(n).padStart(2, '0');
    const format = resolveDateFormat(element, valueType);
    return format
      .replace('YYYY', String(value.getFullYear()))
      .replace('MM', pad(value.getMonth() + 1))
      .replace('DD', pad(value.getDate()))
      .replace('HH', pad(value.getHours()))
      .replace('mm', pad(value.getMinutes()))
      .replace('ss', pad(value.getSeconds()));
  }
  if (typeof value === 'boolean') {
    const fieldProps = getFieldProps(element);
    const checked = fieldProps?.checkedChildren;
    const unchecked = fieldProps?.unCheckedChildren;
    if (value && typeof checked === 'string') return checked;
    if (!value && typeof unchecked === 'string') return unchecked;
    return value ? texts.switchOpen : texts.switchClose;
  }
  if (typeof value === 'object') {
    const label = (value as { label?: unknown }).label;
    if (label !== undefined) return String(label);
    return '';
  }
  return String(value);
};

/** 标签值文案：多选用 ` | ` 连接，范围用 ` - ` 连接 */
export const formatValue = (
  element: FilterElement,
  value: unknown,
  kind: EditKind,
  texts: CompactFilterFormatTexts,
  valueType?: string,
): string => {
  if (isEmptyValue(value)) return '';
  if (isPasswordField(element)) return '••••••';
  if (Array.isArray(value)) {
    const rawParts = value.map((item) =>
      formatSingleValue(element, item, texts, valueType),
    );
    const parts = rawParts.filter(Boolean);
    const isRange =
      kind === 'range' ||
      (value.length <= 2 &&
        (String(valueType || element.props.valueType || '').includes('Range') ||
          (value.length === 2 && value.some((item) => isDateLike(item)))));
    // 原生 digitRange 从空数组只填首端时产生单元素数组 [10]（尾端缺失），
    // 与 [10, undefined] 等价，同样要保留方向标记。
    if (isRange && value.length <= 2) {
      // 单边范围保留方向语义：只有首值是 >=，只有尾值是 <=，
      // 否则两种情况标签都是裸值、无法区分。
      // 哪侧为空看原始端点，不能看格式化文案：端点有值但文案为空
      // （如 valueEnum 把 0 的 text 设为 ''）时仍是双边范围，
      // 按文案判断会误报单边方向。
      const startEmpty = isEmptyValue(value[0]);
      const endEmpty = isEmptyValue(value[1]);
      if (startEmpty !== endEmpty) {
        // 唯一端点文案为空（如 valueEnum text: ''）时不加方向前缀，
        // 否则标签只剩孤立的 ≥ / ≤；回落到下方拼接逻辑
        const text = startEmpty ? rawParts[1] : rawParts[0];
        if (text) return startEmpty ? `≤ ${text}` : `≥ ${text}`;
      }
      if (!startEmpty && !endEmpty) {
        // 双边保留位置拼接，某一侧文案为空也不塌缩成单边；
        // 两侧文案都为空时没有可见内容，回落到下方，避免只剩孤立的分隔符
        if (parts.length) return rawParts.join(' - ');
      }
    }
    return parts.join(isRange ? ' - ' : ' | ');
  }
  return formatSingleValue(element, value, texts, valueType);
};

// 直接使用 ProFormSelect 时没有 valueType，编辑和清空都应按组件的实际模式判断。
export const getSelectBehavior = (element: FilterElement) => {
  const props = getFieldProps(element);
  const search = isSearchSelect(element.type);
  const mode =
    props?.mode ?? element.props.mode ?? (search ? 'multiple' : undefined);
  return {
    native: search || props?.labelInValue === true,
    multiple: mode === 'multiple' || mode === 'tags',
  };
};

/** 判定字段的编辑形态：字段助手标记优先，其次 valueType / 选项推断 */
export const getEditKind = (field: FieldMeta): EditKind => {
  const { element } = field;
  const helperKind = (
    element.type as { compactFilterKind?: CompactFilterFieldKind }
  )?.compactFilterKind;
  const { native, multiple: isMultipleMode } = getSelectBehavior(element);
  // 静态选项面板只写入原始值，由原控件处理搜索和带标签的值。
  if (native) return 'generic';
  const hasOptions = !!getFieldOptions(element);

  if (helperKind === 'select') {
    if (!hasOptions) return 'generic';
    return isMultipleMode ? 'multiple' : 'single';
  }
  if (helperKind === 'multiple') {
    return hasOptions ? 'multiple' : 'generic';
  }
  if (helperKind) return helperKind;

  const valueType = String(element.props.valueType || '');
  if (valueType === 'select' || valueType === 'radio') {
    if (!hasOptions) return 'generic';
    return isMultipleMode ? 'multiple' : 'single';
  }
  if (valueType === 'checkbox') {
    return hasOptions ? 'multiple' : 'generic';
  }
  if (valueType.includes('Range') || valueType === 'digitRange') {
    return 'range';
  }
  if (valueType === 'password') return 'text';
  if (
    [
      'textarea',
      'digit',
      'date',
      'dateTime',
      'dateWeek',
      'dateMonth',
      'dateQuarter',
      'dateYear',
      'time',
      'switch',
      'slider',
      'cascader',
      'treeSelect',
    ].includes(valueType)
  ) {
    return 'generic';
  }
  if (hasOptions && valueType !== 'text' && valueType !== 'textarea') {
    return isMultipleMode ? 'multiple' : 'single';
  }
  return 'text';
};

export const collectFields = (items: React.ReactNode[]): FieldMeta[] => {
  const fields: FieldMeta[] = [];
  const walk = (nodes: React.ReactNode[]) => {
    nodes.forEach((node) => {
      if (!React.isValidElement(node)) return;
      const element = node as FilterElement;
      const displayName = (element.type as { displayName?: string })
        ?.displayName;
      if (displayName === 'ProForm-Group' || element.type === React.Fragment) {
        // 字段常被包在 Fragment 里复用（如 const fields = <>...</>），
        // 必须展开收集，否则字段为空、点击尾部 input 不会出现筛选面板。
        walk(React.Children.toArray(element.props.children));
        return;
      }
      const namePath = toNamePath(element.props.name);
      if (!namePath.length) {
        if (
          (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process
            ?.env?.NODE_ENV !== 'production'
        ) {
          // 未命名元素 / ProFormDependency 无法作为筛选条件收集，开发期提示避免静默丢失
          console.warn(
            displayName === 'ProFormDependency'
              ? '[CompactFilter] ProFormDependency 无法作为筛选字段收集，其内部字段不会出现在添加列表中，请直接声明字段。'
              : '[CompactFilter] 未设置 name 的子元素无法作为筛选字段收集，已忽略。',
          );
        }
        return;
      }
      const fieldProps = getFieldProps(element);
      fields.push({
        key: namePath.join('.'),
        namePath,
        label: element.props.label ?? element.props.title ?? namePath.join('.'),
        element,
        disabled: isFieldDisabled(fieldProps?.disabled),
        readonly: !!element.props.readonly,
        password: isPasswordField(element),
        valueType: String(
          element.props.valueType ||
            (element.type as { compactFilterValueType?: string })
              ?.compactFilterValueType ||
            '',
        ),
      });
    });
  };
  walk(items);
  return fields;
};
