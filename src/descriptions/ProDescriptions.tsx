import { ConfigProvider, Descriptions, Space } from 'antd';
import { useContext, useEffect, useMemo } from 'react';
import { mergeWithBuiltinValueTypeMap } from '../field/ValueTypeToComponent';
import ProForm from '../form';
import ProConfigContext, { ProConfigProvider } from '../provider';
import ProSkeleton from '../skeleton';
import {
  ErrorBoundary,
  LabelIconTip,
  stringify,
  useEditableMap,
} from '../utils';
import type { DescriptionsItemType } from '../utils/antdTypes';
import { schemaToDescriptionsItem } from './schemaToDescriptionsItem';
import type { ProDescriptionsActionType, ProDescriptionsProps } from './typing';
import type { ProDescriptionsRequestResult } from './useFetchData';
import useFetchData from './useFetchData';

const DefaultProDescriptionsDom = (dom: { children: React.ReactNode }) =>
  dom.children;

const ProDescriptions = <RecordType extends object, ValueType = 'text'>(
  props: ProDescriptionsProps<RecordType, ValueType>,
) => {
  const {
    request,
    columns,
    params,
    dataSource,
    onDataSourceChange,
    formProps,
    editable,
    loading,
    onLoadingChange,
    actionRef,
    onRequestError,
    emptyText: _emptyText,
    styles,
    ...rest
  } = props;

  const proContext = useContext(ProConfigContext);
  const context = useContext(ConfigProvider.ConfigContext);

  const action = useFetchData<
    RecordType,
    ProDescriptionsRequestResult<RecordType>
  >(
    async () => {
      const data = request ? await request(params) : { data: {} as RecordType };
      return data;
    },
    {
      onRequestError,
      paramsKey: stringify(params),
      manual: !request,
      dataSource,
      loading,
      onLoadingChange,
      onDataSourceChange,
    },
  );

  const editableUtils = useEditableMap<RecordType>({
    ...props.editable,
    childrenColumnName: undefined,
    dataSource: action.dataSource as RecordType,
    setDataSource: action.setDataSource as (dataSource: RecordType) => void,
  });

  const valueTypeMap = useMemo(
    () => mergeWithBuiltinValueTypeMap(proContext.valueTypeMap),
    [proContext.valueTypeMap],
  );

  const coreAction = useMemo(() => {
    const base = {
      reload: action.reload,
      dataSource: action.dataSource,
      setDataSource: action.setDataSource,
    };
    if (editable && editableUtils) {
      return {
        ...base,
        ...editableUtils,
      } as ProDescriptionsActionType<RecordType>;
    }
    return base as ProDescriptionsActionType<RecordType>;
  }, [
    action.reload,
    action.dataSource,
    action.setDataSource,
    editable,
    editableUtils,
  ]);

  useEffect(() => {
    if (actionRef) {
      actionRef.current = coreAction;
    }
  }, [actionRef, coreAction]);

  const schemaContent = useMemo(() => {
    const resolvedColumns = (columns || [])
      .filter((item) => {
        if (!item) return false;
        if (
          item?.valueType &&
          ['index', 'indexBorder'].includes(item?.valueType as string)
        ) {
          return false;
        }
        return !item?.hideInDescriptions;
      })
      .sort((a, b) => {
        const orderA = a.order;
        const orderB = b.order;
        if (orderA != null || orderB != null) {
          return (orderB ?? 0) - (orderA ?? 0);
        }
        return (b.index || 0) - (a.index || 0);
      });

    return schemaToDescriptionsItem(
      resolvedColumns as import('./typing').ProDescriptionsColumn[],
      action.dataSource as Record<string, unknown> | undefined,
      coreAction,
      editable ? editableUtils : undefined,
      props.emptyText,
    );
  }, [
    columns,
    action.dataSource,
    coreAction,
    editable,
    editableUtils,
    props.emptyText,
  ]);

  if (action.loading || (action.loading === undefined && request)) {
    return <ProSkeleton type="descriptions" list={false} pageHeader={false} />;
  }

  const { options, children } = schemaContent;

  const FormComponent = editable ? ProForm : DefaultProDescriptionsDom;

  let title = null;
  if (rest.title || rest.tooltip) {
    title = <LabelIconTip label={rest.title} tooltip={rest.tooltip} />;
  }

  const className = context.getPrefixCls('pro-descriptions');
  return (
    <ErrorBoundary>
      <ProConfigProvider valueTypeMap={valueTypeMap}>
        <FormComponent
          key="form"
          form={props.editable?.form}
          component={false}
          submitter={false}
          {...formProps}
          onFinish={undefined}
        >
          <Descriptions
            className={className}
            {...rest}
            styles={
              typeof styles === 'function'
                ? styles
                : {
                    ...styles,
                    content: {
                      minWidth: 0,
                      ...styles?.content,
                    },
                  }
            }
            extra={
              options || rest.extra ? (
                <Space>
                  {options}
                  {rest.extra}
                </Space>
              ) : undefined
            }
            title={title}
            items={children as DescriptionsItemType[]}
          />
        </FormComponent>
      </ProConfigProvider>
    </ErrorBoundary>
  );
};

export { ProDescriptions };
export default ProDescriptions;
