import type React from 'react';
import type {
  ProSchemaValueEnumMap,
  ProSchemaValueEnumObj,
} from '../../utils/valueEnumType';
import type { IntlType } from '../intl';
import type { ProAliasToken } from './aliasToken';

export type BaseProFieldFC<FieldProps = Record<string, unknown>> = {
  text: React.ReactNode;
  fieldProps?: FieldProps;
  mode?: ProFieldFCMode;
  light?: boolean;
  label?: React.ReactNode;
  valueEnum?: ProSchemaValueEnumObj | ProSchemaValueEnumMap;
  proFieldKey?: React.Key;
};

export type ProFieldFCMode = 'read' | 'edit' | 'update';

export type ProFieldFCRenderProps<
  Value = unknown,
  FieldProps = Record<string, unknown>,
  ChangeArgs extends unknown[] = unknown[],
> = {
  mode?: ProFieldFCMode;
  readonly?: boolean;
  placeholder?: React.ReactNode;
  value?: Value;
  onChange?(...args: ChangeArgs): void;
} & Partial<BaseProFieldFC<FieldProps>>;

export type ProRenderFieldPropsType<
  Value = unknown,
  FieldProps = Record<string, unknown>,
> = {
  render?: (
    text: Value,
    props: Omit<
      ProFieldFCRenderProps<Value, FieldProps>,
      'value' | 'onChange'
    > &
      Record<string, unknown>,
    dom: React.JSX.Element,
  ) => React.JSX.Element;
  formItemRender?: (
    text: Value,
    props: ProFieldFCRenderProps<Value, FieldProps> & Record<string, unknown>,
    dom: React.JSX.Element,
  ) => React.JSX.Element;
};

export type ParamsType = Record<string, unknown>;

export type ConfigContextPropsType = {
  intl?: IntlType;
  valueTypeMap?: Record<string, ProRenderFieldPropsType>;
  token: ProAliasToken;
  /** CSS-variable view used only by the style hooks. */
  styleToken?: ProAliasToken;
  hashId?: string;
  hashed?: boolean;
  dark?: boolean;
  prefixCls?: string;
};
