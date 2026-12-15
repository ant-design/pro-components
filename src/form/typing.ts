import type { ColProps, FormItemProps, RowProps } from 'antd';
import type React from 'react';
import type {
  ProFieldProps,
  ProFieldValueType,
  ProFormBaseGroupProps,
  ProSchema,
  SearchConvertKeyFn,
} from '../utils/typing';
import type { ProFormInstance } from './BaseForm/typing';
import type { CaptFieldRef } from './components/Captcha/typing';
import type { ProFormItemProps } from './components/FormItem/typing';

/**
 * ProForm 栅格布局配置，用于 `ProForm` / `ModalForm` 等 layout 及 `ProForm.Group`、`ProFormList`
 */
export interface ProFormGridConfig {
  /**
   * @name 是否开启栅格布局（Row + Col 包裹字段）
   * @default false
   */
  grid?: boolean;
  /**
   * @name 字段级 Col 配置，仅在 `grid` 为 true 时生效
   *
   * 未设置 `span` / `xs` 时，字段默认占满一行（`xs: 24`）
   */
  colProps?: ColProps;
  /**
   * @name 表单 Row 配置，仅在 `grid` 为 true 时生效
   * @default { gutter: 8 }
   */
  rowProps?: RowProps;
}

export type ProFormItemCreateConfig<
  Value = unknown,
  DefaultProps = Record<string, unknown>,
> = {
  /** 自定义类型 */
  valueType?: ProFieldValueType;
  /** 自定义 lightMode */
  customLightMode?: boolean;
  /** Light mode 自定义的 label 模式 */
  lightFilterLabelFormatter?: (value: Value) => string;
  /** 默认的props，如果用户设置会被覆盖 */
  defaultProps?: DefaultProps;
  /** @name 不使用默认的宽度 */
  ignoreWidth?: boolean;
} & ProFormItemProps;

// 给控件扩展的通用的属性
export type ExtendsProps<
  Params = Record<string, unknown>,
  Values = Record<string, unknown>,
> = {
  secondary?: boolean;
  allowClear?: boolean;
  bordered?: boolean;
  colSize?: number;
  /**
   * 需要与 request 配合使用
   *
   * @name 网络请求用的输出，会触发reload
   */
  params?: ((form: ProFormInstance<Values>) => Params) | Params;

  /** @name 需要放在formItem 时使用 */
  ignoreFormItem?: boolean;

  /**
   * 实验性质，可能 api 会有改动，谨慎使用
   *
   * @name 只读模式
   */
  readonly?: boolean;

  /**
   * @name 获取时转化值，一般用于将数据格式化为组件接收的格式
   */
  convertValue?: SearchConvertKeyFn;

  /**
   * 给 protable 开的口子
   *
   * @name 自定义的 formItemProps
   */
  formItemProps?: FormItemProps;
  /** 给自定义组件行为开的口子 */
  fieldConfig?: ProFormItemCreateConfig;

  // 给proForm添加fieldRef,用来获取暴露的方法
  fieldRef?: React.Ref<CaptFieldRef | null | undefined>;
};

export type ProFormGroupProps = ProFormBaseGroupProps & ProFormGridConfig;

export type { ProFormBaseGroupProps };

export type FieldProps<K> = {
  style?: React.CSSProperties;
  width?: string;
  ref?: React.Ref<K>;
};

export type LightFilterFooterRender =
  | ((
      /**
       * @name 确认选择的值
       */
      onConfirm?: (e?: React.MouseEvent) => void,
      /**
       * @name 清除选择
       */
      onClear?: (e?: React.MouseEvent) => void,
    ) => JSX.Element | false)
  | false;

/**
 * Pro 表单项公共属性：继承 `ProFormItemProps`（含 antd `Form.Item` 的 `layout` / `labelCol` / `wrapperCol`），
 * 字段级 `layout` 可覆盖上层 `ProForm` 的 `layout`
 */
export type ProFormFieldItemProps<T = Record<string, unknown>, K = unknown> = {
  /**
   * @name 设置到控件上的属性
   *
   * @example 设置select 多选
   * <ProFormSelect fieldProps={{mode:"multiple"}} />
   * @example 设置select 多选
   * <ProFormText fieldProps={{placeholder:"请输入！"}} />
   */
  fieldProps?: Partial<FieldProps<K> & T>;
  /**
   * @name 输入的描述，没有值的时候展示
   */
  placeholder?: string | string[];
  /**
   * @name 是否是次要控件，只针对 LightFilter 下有效
   */
  secondary?: boolean;
  /**
   * @name 只读模式渲染文本,没有值的时候展示
   */
  emptyText?: React.ReactNode;
  /**
   * @name 是否使用 swr 来缓存 缓存可能导致数据更新不及时，请谨慎使用，尤其是页面中多个组件 name 相同
   *
   * @default false
   */
  cacheForSwr?: boolean;
  /**
   * @name disabled=true 时控件不可用
   */
  disabled?: boolean;
  /**
   * @type auto 使用组件默认的宽度
   * @type xs=104px 适用于短数字、短文本或选项。
   * @type sm=216px 适用于较短字段录入、如姓名、电话、ID 等。
   * @type md=328px 标准宽度，适用于大部分字段长度。
   * @type lg=440px 适用于较长字段录入，如长网址、标签组、文件路径等。
   * @type xl=552px 适用于长文本录入，如长链接、描述、备注等，通常搭配自适应多行输入框或定高文本域使用。
   */
  width?: number | 'sm' | 'md' | 'xl' | 'xs' | 'lg';
  /**
   * @name 设置到 ProField 上面的 Props，内部属性
   */
  proFieldProps?: ProFieldProps;

  /**
   * @name QueryFilter 上的footer
   *
   * @example 自定义清除按钮
   * footerRender={(onConfirm,onClear)=>{ return <Button onClick={onClear}>清除</Button> }}
   */
  footerRender?: LightFilterFooterRender;

  children?: React.ReactNode;
} & Omit<ProFormItemProps, 'valueType'> &
  Pick<ProFormGridConfig, 'colProps' | 'rowProps'> &
  ExtendsProps;

/**
 * load remote data props
 */
export type ProFormFieldRemoteProps = Pick<
  ProSchema,
  'debounceTime' | 'request' | 'valueEnum' | 'params'
>;

export { PRO_FIELD_SCHEMA_LAYOUT_VALUE_TYPES } from '../utils/typing';
export type {
  ProFieldBuiltinValueType,
  ProFieldSchemaLayoutValueType,
  ProFieldValueObjectType,
  ProFieldValueType,
  ProFieldValueTypeInput,
} from '../utils/typing';
