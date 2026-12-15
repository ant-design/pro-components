import { Badge, Space } from 'antd';
import type { CSSProperties, ReactNode } from 'react';
import React from 'react';
import type {
  ProSchemaValueEnumMap,
  ProSchemaValueEnumObj,
} from '../valueEnumType';

/**
 * 获取类型的 type
 *
 * @param obj
 */
function getType(obj: unknown) {
  const type =
    Object.prototype.toString
      .call(obj)
      .match(/^\[object (.*)]$/)?.[1]
      ?.toLowerCase() ?? typeof obj;
  if (type === 'string' && typeof obj === 'object') return 'object'; // Let "new String('')" return 'object'
  if (obj === null) return 'null'; // PhantomJS has type "DOMWindow" for null
  if (obj === undefined) return 'undefined'; // PhantomJS has type "DOMWindow" for undefined
  return type;
}

type StatusProps = {
  className?: string;
  style?: CSSProperties;
  children?: React.ReactNode;
};

export const ProFieldBadgeColor: React.FC<StatusProps & { color: string }> = ({
  color,
  children,
}) => <Badge color={color} text={children} />;

export const objectToMap = (
  value: ProSchemaValueEnumMap | ProSchemaValueEnumObj | undefined,
): ProSchemaValueEnumMap => {
  if (getType(value) === 'map') {
    return value as ProSchemaValueEnumMap;
  }
  return new Map(Object.entries(value || {}));
};

const TableStatus: {
  Success: React.FC<StatusProps>;
  Error: React.FC<StatusProps>;
  Processing: React.FC<StatusProps>;
  Default: React.FC<StatusProps>;
  Warning: React.FC<StatusProps>;
  success: React.FC<StatusProps>;
  error: React.FC<StatusProps>;
  processing: React.FC<StatusProps>;
  default: React.FC<StatusProps>;
  warning: React.FC<StatusProps>;
} = {
  Success: ({ children }) => <Badge status="success" text={children} />,
  Error: ({ children }) => <Badge status="error" text={children} />,
  Default: ({ children }) => <Badge status="default" text={children} />,
  Processing: ({ children }) => <Badge status="processing" text={children} />,
  Warning: ({ children }) => <Badge status="warning" text={children} />,
  success: ({ children }) => <Badge status="success" text={children} />,
  error: ({ children }) => <Badge status="error" text={children} />,
  default: ({ children }) => <Badge status="default" text={children} />,
  processing: ({ children }) => <Badge status="processing" text={children} />,
  warning: ({ children }) => <Badge status="warning" text={children} />,
};

/**
 * 转化 text 和 valueEnum 通过 type 来添加 Status
 *
 * @param text
 * @param valueEnumParams
 * @param key
 */
type LabelInValueItem = {
  label?: ReactNode;
  title?: ReactNode;
  value?: unknown;
};
type ProFieldTextValue =
  | string
  | number
  | React.ReactElement
  | LabelInValueItem
  | (string | number | React.ReactElement | LabelInValueItem)[];

export const proFieldParsingText = (
  text: ProFieldTextValue,
  valueEnumParams: ProSchemaValueEnumMap | ProSchemaValueEnumObj,
  key?: number | string,
): React.ReactNode => {
  if (Array.isArray(text)) {
    return (
      <Space key={key} separator="," size={2} wrap>
        {text.map((value, index) =>
          proFieldParsingText(value, valueEnumParams, index),
        )}
      </Space>
    );
  }

  if (typeof text === 'object' && text !== null) {
    if (React.isValidElement(text)) {
      return text;
    }
    const item: LabelInValueItem = text as LabelInValueItem;
    return item.label ?? item.title ?? '';
  }

  const valueEnum = objectToMap(valueEnumParams);

  if (!valueEnum.has(text) && !valueEnum.has(`${text}`)) {
    return text;
  }

  const domText = valueEnum.get(text) ?? valueEnum.get(String(text));
  if (domText == null) {
    return <React.Fragment key={key}>{text}</React.Fragment>;
  }
  if (typeof domText !== 'object' || !('text' in domText)) {
    return <React.Fragment key={key}>{domText}</React.Fragment>;
  }

  const { status, color } = domText;
  const Status =
    status && Object.prototype.hasOwnProperty.call(TableStatus, status)
      ? TableStatus[status as keyof typeof TableStatus]
      : undefined;

  // 如果类型存在优先使用类型
  if (Status) {
    return <Status key={key}>{domText.text}</Status>;
  }

  // 如果不存在使用颜色
  if (color) {
    return (
      <ProFieldBadgeColor key={key} color={color}>
        {domText.text}
      </ProFieldBadgeColor>
    );
  }
  // 什么都没有使用 text
  return <React.Fragment key={key}>{domText.text}</React.Fragment>;
};
