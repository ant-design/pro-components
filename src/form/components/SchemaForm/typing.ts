import type { FormInstance, FormItemProps, FormProps } from 'antd';
import type {
  ProCoreActionType,
  ProSchema,
  ProSchemaComponentTypes,
  SearchConvertKeyFn,
  SearchTransformKeyFn,
} from '../../../utils';
import type { NamePath } from '../../../utils/antdTypes';
import type { CommonFormProps } from '../../BaseForm/BaseForm';
import type {
  CompactFilterProps,
  DrawerFormProps,
  LightFilterProps,
  ModalFormProps,
  ProFormProps,
  QueryFilterProps,
  StepFormProps,
  StepsFormProps,
} from '../../layouts';
import type { ProFormGridConfig } from '../../typing';

export type ExtraProColumnType = {
  tooltip?: React.ReactNode;
  key?: React.Key;
  className?: string;
  /**
   * @type auto 使用组件默认的宽度
   * @type xs=104px 适用于短数字、短文本或选项。
   * @type sm=216px 适用于较短字段录入、如姓名、电话、ID 等。
   * @type md=328px 标准宽度，适用于大部分字段长度。
   * @type lg=440px 适用于较长字段录入，如长网址、标签组、文件路径等。
   * @type xl=552px 适用于长文本录入，如长链接、描述、备注等，通常搭配自适应多行输入框或定高文本域使用。
   */
  width?: string | number;

  /** 表单控件宽度。与表格共用 columns 时，可用它覆盖 width */
  formWidth?: number | 'xs' | 'sm' | 'md' | 'lg' | 'xl';

  name?: NamePath | NamePath[];
  defaultKeyWords?: string;
} & Pick<ProFormGridConfig, 'rowProps' | 'colProps'>;

/**
 * ProForm 支持的相关类型
 */
export type ProFormPropsType<T, ValueType = 'text'> =
  | ((
      | ({ layoutType?: 'Form' } & ProFormProps<T>)
      | ({ layoutType: 'DrawerForm' } & DrawerFormProps<T>)
      | ({ layoutType: 'ModalForm' } & ModalFormProps<T>)
      | ({ layoutType: 'QueryFilter' } & QueryFilterProps<T>)
      | ({ layoutType: 'LightFilter' } & LightFilterProps<T>)
      | ({ layoutType: 'CompactFilter' } & CompactFilterProps<T>)
      | ({ layoutType: 'StepForm' } & StepFormProps<T>)
      | ({ layoutType: 'Embed' } & Omit<ProFormProps<T>, 'children'>)
    ) & {
      columns: ProFormColumnsType<T, ValueType>[];
    })
  | ({
      layoutType: 'StepsForm';
      columns: ProFormColumnsType<T, ValueType>[][];
    } & StepsFormProps<T>);

/** ProForm 的特色 layout */
export type ProFormLayoutType = ProFormPropsType<unknown>['layoutType'];

export type FormFieldType =
  'group' | 'formList' | 'formSet' | 'divider' | 'dependency';

export type ProFormColumnsType<
  T = Record<string, unknown>,
  ValueType = 'text',
  FieldValue = unknown,
> = ProSchema<
  T,
  ExtraProColumnType & {
    index?: number;
    /**
     * 每个表单占据的格子大小
     *
     * @param 总宽度 = span* colSize
     * @param 默认为 1
     */
    colSize?: number;
    /** 是否只读模式 */
    readonly?: boolean;
    /** 是否隐藏字段；QueryFilter 中隐藏字段不占用栅格位置 */
    hidden?: boolean;
    /** 搜索表单的默认值 */
    initialValue?: unknown;
    /**
     * @name 获取时转化值，一般用于将数据格式化为组件接收的格式
     * @param value 字段的值
     * @param namePath 字段的name
     * @returns 字段新的值
     *
     *
     * @example a,b => [a,b]     convertValue: (value,namePath)=> value.split(",")
     * @example string => json   convertValue: (value,namePath)=> JSON.parse(value)
     * @example number => date   convertValue: (value,namePath)=> Dayjs(value)
     * @example YYYY-MM-DD => date   convertValue: (value,namePath)=> Dayjs(value,"YYYY-MM-DD")
     * @example  string => object   convertValue: (value,namePath)=> { return {value,label:value} }
     */
    convertValue?: SearchConvertKeyFn<FieldValue>;
    /**
     * @name 提交时转化值，一般用于将值转化为提交的数据
     * @param value 字段的值
     * @param namePath 字段的name
     * @param allValues 所有的字段
     * @returns 字段新的值，如果返回对象，会和所有值 merge 一次
     *
     * @example {name:[a,b] => {name:a,b }    transform: (value,namePath,allValues)=> value.join(",")
     * @example {name: string => { newName:string }    transform: (value,namePath,allValues)=> { newName:value }
     * @example {name:dayjs} => {name:string transform: (value,namePath,allValues)=> value.format("YYYY-MM-DD")
     * @example {name:dayjs}=> {name:时间戳} transform: (value,namePath,allValues)=> value.valueOf()
     * @example {name:{value,label}} => { name:string} transform: (value,namePath,allValues)=> value.value
     * @example {name:{value,label}} => { valueName,labelName  } transform: (value,namePath,allValues)=> { valueName:value.value, labelName:value.name }
     */
    transform?: SearchTransformKeyFn<FieldValue, T>;
    /** Form 的排序 */
    order?: number;
    /** 嵌套子项 */
    columns?:
      | ProFormColumnsType<T, ValueType | FormFieldType>[]
      | ((values: T) => ProFormColumnsType<T, ValueType | FormFieldType>[]);
  },
  ProSchemaComponentTypes,
  ValueType | FormFieldType,
  unknown,
  FieldValue
>;

type WithoutHtmlAction<P> = P extends object ? Omit<P, 'action'> : P;
export type FormSchema<T = Record<string, unknown>, ValueType = 'text'> = {
  title?:
    | React.ReactNode
    | ((
        schema: ProFormColumnsType<T, ValueType>,
        type: 'form',
        dom: React.ReactNode,
      ) => React.ReactNode);
  description?: React.ReactNode;
  steps?: StepFormProps[];
  type?: ProSchemaComponentTypes;
  action?: React.MutableRefObject<ProCoreActionType | undefined>;
  /**
   * @default true
   * Fine-grained control over when to update
   */
  shouldUpdate?: boolean | ((newValues: T, oldValues?: T) => boolean);
} & Omit<FormProps<T>, 'onFinish' | 'onReset' | 'action'> &
  WithoutHtmlAction<ProFormPropsType<T, ValueType>> &
  /**
   * 与各 layout 分支内的 CommonFormProps 重叠，用于 layoutType 未收窄时仍可写 grid/request 等
   */
  CommonFormProps<T> & {
    open?: boolean;
  };

export type ProFormRenderValueTypeItem<
  T,
  ValueType,
  FieldProps = Record<string, unknown>,
  ItemProps = FormItemProps,
> = {
  label: React.ReactNode;
  getFieldProps?: () => FieldProps;
  getFormItemProps?: () => ItemProps;
} & ProFormColumnsType<T, ValueType>;

export type ProFormRenderValueTypeHelpers<T, ValueType> = {
  originItem: ProFormColumnsType<T, ValueType>;
  type: ProSchemaComponentTypes;
  formRef: React.MutableRefObject<FormInstance<T> | undefined>;
  /**
   * @param listContext #8561 formList 按行求值时携带的行号上下文，
   *   函数式 title / fieldProps / formItemProps 可拿到 rowIndex
   */
  genItems: (
    items: ProFormColumnsType<T, ValueType>[],
    listContext?: { rowIndex?: number },
  ) => React.ReactNode[];
} & Pick<FormSchema<T, ValueType>, 'action'>;

export type ItemType<T, ValueType> = Omit<
  ProFormRenderValueTypeItem<T, ValueType>,
  'key'
> & {
  key?: React.Key;
};

export type ProSchemaRenderValueTypeFunction = <T, ValueType>(
  item: ItemType<T, ValueType>,
  helpers: ProFormRenderValueTypeHelpers<T, ValueType>,
) => React.ReactNode;
