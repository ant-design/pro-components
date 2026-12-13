import type { RefSelectProps, SelectProps } from 'antd';
import React, { useContext, useMemo } from 'react';
import { FieldSelect } from '../../../field/FieldLoaders';
import {
  mergeFormValueTypeMap,
  type ValueTypeRenderFallback,
} from '../../../field/ValueTypeToComponent';
import { ProConfigProvider, ProProvider } from '../../../provider';
import { runFunction } from '../../../utils';
import type {
  BaseOptionType,
  DefaultOptionType,
} from '../../../utils/antdTypes';
import FieldContext from '../../FieldContext';
import type {
  ProFormFieldItemProps,
  ProFormFieldRemoteProps,
} from '../../typing';
import ProFormField from '../Field';

const FALLBACK_VALUE_TYPE_MAP: Record<string, ValueTypeRenderFallback> = {
  select: {
    render: (text, props) => (
      <FieldSelect
        {...props}
        text={text as React.ComponentProps<typeof FieldSelect>['text']}
      />
    ),
    formItemRender: (text, props) => (
      <FieldSelect
        {...props}
        text={text as React.ComponentProps<typeof FieldSelect>['text']}
      />
    ),
  },
};

export type ProFormSelectProps<
  ValueType = unknown,
  OptionType extends BaseOptionType = DefaultOptionType,
> = ProFormFieldItemProps<
  SelectProps<ValueType, OptionType> & {
    /**
     * 是否在输入框聚焦时触发搜索
     *
     * @default false
     */
    searchOnFocus?: boolean;
    /**
     * 选择完一个之后是否清空搜索项重新搜索
     *
     * @default false
     */
    resetAfterSelect?: boolean;
  },
  RefSelectProps
> & {
  options?: SelectProps<ValueType, OptionType>['options'] | string[];
  mode?: SelectProps<ValueType, OptionType>['mode'] | 'single';
  showSearch?: SelectProps<ValueType, OptionType>['showSearch'];
  readonly?: boolean;
  onChange?: SelectProps<ValueType, OptionType>['onChange'];
  /**
   * 当搜索关键词发生变化时是否请求远程数据
   *
   * 设为 false 时仅在初始化拉取一次全量数据，后续搜索走本地过滤
   *
   * @default true
   */
  fetchDataOnSearch?: boolean;
} & ProFormFieldRemoteProps;

/**
 * 选择框
 *
 * @param fieldProps
 * @param children
 * @param params
 * @param proFieldProps
 * @param mode
 * @param valueEnum
 * @param request
 * @param showSearch
 * @param options
 * @param rest
 * @param ref
 */
const ProFormSelectComponents = <
  T,
  OptionType extends BaseOptionType = DefaultOptionType,
>(
  {
    fieldProps,
    children,
    params,
    proFieldProps,
    mode,
    valueEnum,
    request,
    showSearch,
    options,
    fetchDataOnSearch,
    ...rest
  }: ProFormSelectProps<T, OptionType>,
  ref: React.ForwardedRef<unknown>,
) => {
  const context = useContext(FieldContext);
  const proContext = useContext(ProProvider);
  const valueTypeMap = useMemo(
    () =>
      mergeFormValueTypeMap(proContext.valueTypeMap, FALLBACK_VALUE_TYPE_MAP),
    [proContext.valueTypeMap],
  );
  return (
    <ProConfigProvider valueTypeMap={valueTypeMap}>
      <ProFormField<unknown>
        valueEnum={runFunction(valueEnum)}
        request={request}
        params={params}
        valueType="select"
        fieldConfig={{ customLightMode: true }}
        fieldProps={
          {
            options,
            mode,
            showSearch,
            fetchDataOnSearch,
            getPopupContainer: context.getPopupContainer,
            ...fieldProps,
          } as SelectProps & Record<string, unknown>
        }
        ref={ref}
        proFieldProps={proFieldProps}
        {...rest}
      >
        {children}
      </ProFormField>
    </ProConfigProvider>
  );
};

const SearchSelect = React.forwardRef<unknown, ProFormSelectProps>(
  (
    {
      fieldProps,
      children,
      params,
      proFieldProps,
      mode,
      valueEnum,
      request,
      options,
      fetchDataOnSearch,
      ...rest
    },
    ref,
  ) => {
    const finalMode = fieldProps?.mode || mode || 'multiple';
    const props: Omit<SelectProps, 'options'> & {
      options?: ProFormSelectProps['options'];
      fetchDataOnSearch?: boolean;
    } = {
      options,
      labelInValue: true,
      showSearch: true,
      suffixIcon: null,
      autoClearSearchValue: true,
      optionLabelProp: 'label',
      fetchDataOnSearch,
      ...fieldProps,
      mode:
        finalMode === 'single' ? undefined : (finalMode as 'multiple' | 'tags'), // 确保mode正确设置
    };
    const context = useContext(FieldContext);
    const proContext = useContext(ProProvider);
    const valueTypeMap = useMemo(
      () =>
        mergeFormValueTypeMap(proContext.valueTypeMap, FALLBACK_VALUE_TYPE_MAP),
      [proContext.valueTypeMap],
    );
    return (
      <ProConfigProvider valueTypeMap={valueTypeMap}>
        <ProFormField<unknown>
          valueEnum={runFunction(valueEnum)}
          request={request}
          params={params}
          valueType="select"
          fieldConfig={{ customLightMode: true }}
          fieldProps={{
            getPopupContainer: context.getPopupContainer,
            ...props,
          }}
          ref={ref}
          proFieldProps={proFieldProps}
          {...rest}
        >
          {children}
        </ProFormField>
      </ProConfigProvider>
    );
  },
);

const ProFormSelect = React.forwardRef(ProFormSelectComponents) as <
  T,
  OptionType extends BaseOptionType = DefaultOptionType,
>(
  props: ProFormSelectProps<T, OptionType>,
) => React.ReactElement;

const ProFormSearchSelect = SearchSelect as <
  T,
  OptionType extends BaseOptionType = DefaultOptionType,
>(
  props: ProFormSelectProps<T, OptionType>,
) => React.ReactElement;

const WrappedProFormSelect = ProFormSelect as (<
  T,
  OptionType extends BaseOptionType = DefaultOptionType,
>(
  props: ProFormSelectProps<T, OptionType>,
) => React.ReactElement) & {
  displayName?: string;
  SearchSelect: typeof ProFormSearchSelect;
};

WrappedProFormSelect.SearchSelect = ProFormSearchSelect;

WrappedProFormSelect.displayName = 'ProFormComponent';

export default WrappedProFormSelect;
