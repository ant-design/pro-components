import type {
  ProFieldRequestData,
  ProFieldValueEnumType,
  RequestOptionsType,
} from '../../../utils';
import type { ProFieldLightProps } from '../../types';

/** Field name mapping reads arbitrary keys only inside Select. */
export type IndexedOption = RequestOptionsType<Record<string, unknown>>;

export type FieldSelectProps<
  FieldProps = Omit<import('antd').SelectProps<unknown>, 'options'> & {
    fetchDataOnSearch?: boolean;
    fieldNames?: { children?: string };
    treeData?: import('../../../utils').RequestOptionsType[];
    options?: import('../../../utils').RequestOptionsType[];
    debounceTime?: number;
  },
> = {
  text: string;
  /** 值的枚举，如果存在枚举，Search 中会生成 select */
  valueEnum?: ProFieldValueEnumType;
  /** 防抖动时间 默认10 单位ms */
  debounceTime?: number;
  /** 从服务器读取选项 */
  request?: ProFieldRequestData;
  /** 重新触发的时机 */
  params?: Record<string, unknown>;

  /** 组件的全局设置 */
  fieldProps?: FieldProps;

  variant?: 'outlined' | 'filled' | 'borderless';
  id?: string;

  /** 默认搜素条件 */
  defaultKeyWords?: string;

  /**
   * 搜索时是否重新触发 request
   * @default true
   * 设为 false 时仅在初始化拉取一次全量数据，后续搜索走本地过滤
   */
  fetchDataOnSearch?: boolean;
} & ProFieldLightProps;

// Select's custom editor receives the control mode when one is configured.
export type FieldSelectFullProps = FieldSelectProps &
  Pick<
    import('antd').SelectProps<unknown>,
    'fieldNames' | 'style' | 'className'
  >;
type FieldProps = Parameters<
  import('../../types').ProFieldFC<FieldSelectFullProps>
>[0];
type EditorArgs = Parameters<NonNullable<FieldProps['formItemRender']>>;
export type SelectFieldProps = Omit<FieldProps, 'formItemRender'> & {
  formItemRender?(
    text: EditorArgs[0],
    props: Omit<import('../../../provider').ProFieldFCRenderProps, 'mode'> &
      Record<string, unknown> & {
        mode?: FieldProps['mode'] | import('antd').SelectProps['mode'];
      },
    dom: EditorArgs[2],
  ): React.JSX.Element;
};
