import { noteOnce } from '@rc-component/util';
import type { TablePaginationConfig } from 'antd';
import { ConfigProvider, Table } from 'antd';
import type {
  FilterValue as AntFilterValue,
  SorterResult,
} from 'antd/es/table/interface';
import type {
  SortOrder,
  TableCurrentDataSource,
} from 'antd/lib/table/interface';
import { clsx } from 'clsx';
import { isEmptyObject, isEqual } from 'es-toolkit/predicate';
import React, {
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ActionType } from '.';
import ProCard from '../card';
import { mergeWithBuiltinValueTypeMap } from '../field/ValueTypeToComponent';
import ProForm, { GridContext } from '../form';
import type { ParamsType } from '../provider';
import ProConfigContext, {
  ProConfigProvider,
  proTheme,
  useIntl,
} from '../provider';
import {
  ErrorBoundary,
  omitUndefined,
  useDeepCompareEffect,
  useEditableArray,
  useRefFunction,
} from '../utils';
import { TableContext, TableProvider } from './Store/Provide';
import { useStyle } from './style';
import { TableSearch } from './TableSearch';
import { TableToolbar } from './TableToolbar';
import { getTableCardBodyStyle, useAlertDom } from './tableView';
import type { FilterValue, OptionSearchProps, ProTableProps } from './typing';
import { useRowSpan } from './useRowSpan';
import { useTableColumns } from './useTableColumns';
import { useMergedPagination } from './useTablePagination';
import { useTableRequest } from './useTableRequest';
import {
  getEditableDataSource,
  useRequestExpansion,
  useRowKey,
} from './useTableRows';
import { useTableSelection } from './useTableSelection';
import {
  flattenColumns,
  genColumnKey,
  getServerFilterResult,
  getServerSorterResult,
  indexFilterColumns,
  isLocalSorter,
  parseServerDefaultColumnConfig,
  resolveTableCardVariant,
  useActionType,
} from './utils';
const tableGridContextValue = {
  grid: false,
  colProps: undefined,
  rowProps: undefined,
} as const;

const emptyObj = {} as Record<string, unknown>;

const ProTable = <T extends object, U extends ParamsType, ValueType>(
  props: ProTableProps<T, U, ValueType> & {
    defaultClassName: string;
  },
) => {
  const {
    cardBordered,
    request,
    className: propsClassName,
    params = emptyObj,
    defaultData,
    headerTitle,
    postData: _postData,
    ghost,
    pagination: propsPagination,
    actionRef: propsActionRef,
    toolBarRender,
    optionsRender,
    onLoad: _onLoad,
    onRequestError: _onRequestError,
    style,
    cardProps,
    tableStyle,
    tableClassName,

    options,
    search,
    name: isEditorTable,
    onLoadingChange: _onLoadingChange,
    rowSelection: propsRowSelection = false,
    beforeSearchSubmit,
    tableAlertRender,
    defaultClassName,
    formRef: propRef,
    type = 'table',
    columnEmptyText = '-',
    toolbar,
    rowKey,
    manualRequest,
    polling: _polling,
    tooltip,
    revalidateOnFocus: _revalidateOnFocus,
    searchFormRender,
    onScroll,
    mergeFields: _mergeFields,
    ...rest
  } = props;
  const { wrapSSR, hashId } = useStyle(props.defaultClassName);

  // 表格卡片未配置 cardBordered / cardProps.variant 时的回退来源
  const { card: cardConfig } = useContext(ConfigProvider.ConfigContext);

  const className = clsx(defaultClassName, propsClassName, hashId);

  /** 通用的来操作子节点的工具类 */
  const actionRef = useRef<ActionType>();
  // antd Table 实例 ref（仅用于转发 scrollTo 能力）
  const antTableRef = useRef<React.ElementRef<typeof Table>>(null);

  const defaultFormRef = useRef();
  const formRef = propRef || defaultFormRef;

  useImperativeHandle(propsActionRef, () => actionRef.current);

  const { columns: propsColumns = [], columnsState } = props;

  const { defaultProFilter, defaultProSort } = useMemo(() => {
    const { sort, filter } = parseServerDefaultColumnConfig(
      flattenColumns(propsColumns),
    );
    return {
      defaultProFilter: filter,
      defaultProSort: sort,
    };
  }, [propsColumns]);

  const [proFilter, setProFilter] =
    useState<Record<string, FilterValue>>(defaultProFilter);
  const [proSort, setProSort] =
    useState<Record<string, SortOrder>>(defaultProSort);

  /**
   * 只有在 proColumns 变化的时候，才会重新更新 proFilter 和 proSort
   * 这样可以避免 columns 变化的时候，filter 和 sort 被重置
   */
  useDeepCompareEffect(() => {
    setProFilter(defaultProFilter);
    setProSort(defaultProSort);
  }, [defaultProFilter, defaultProSort]);

  const intl = useIntl();

  const counter = useContext(TableContext);

  // 设置 name 到 store 中，里面用了 ref ，所以不用担心直接 set
  // 注意：必须在 render 阶段同步 set，否则首次渲染时 cellRenderToFromItem 拿不到 prefixName，
  // 会走到非 name 分支，导致 form 字段路径错乱（详见 protable-editable-onsave-record 测试）
  counter.setPrefixName(props.name);

  const { action, formSearch, setFormSearchWithRef } = useTableRequest(
    props,
    params,
    proFilter,
    proSort,
  );
  // ============================ RowKey ============================
  const getRowKey = useRowKey<T>({ rowKey, name: props.name });

  // Ant Design selection uses the business key even in a named form,
  // where the editable fields themselves are addressed by array position.
  const tableRowKey = useMemo(() => {
    if (typeof rowKey === 'function') return rowKey;
    return (record: T) =>
      (record as Record<PropertyKey, React.Key>)[rowKey ?? 'key'];
  }, [rowKey]);
  const { onCleanSelected, selectedRowKeys, selectedRows, rowSelection } =
    useTableSelection(
      propsRowSelection,
      action.dataSource,
      tableRowKey,
      props.expandable?.childrenColumnName,
    );
  /** 页面编辑的计算 */
  const pagination = useMergedPagination<T, U>({
    propsPagination,
    action,
    intl,
    request,
    type,
  });

  // 监听 pagination 的变化，修正 pageSize
  useDeepCompareEffect(() => {
    if (
      pagination &&
      (pagination.current !== action.pageInfo.current ||
        pagination.pageSize !== action.pageInfo.pageSize)
    ) {
      action.setPageInfo({
        current: pagination.current,
        pageSize: pagination.pageSize,
      });
    }
  }, [pagination]);
  useDeepCompareEffect(() => {
    // request 存在且params不为空，且已经请求过数据才需要设置。
    if (
      props.request &&
      !isEmptyObject(params) &&
      action.dataSource &&
      !isEqual(action.dataSource, defaultData) &&
      action?.pageInfo?.current !== 1
    ) {
      action.setPageInfo({
        current: 1,
      });
    }
  }, [params]);

  // 设置 columnsState 到 store 中（仅在受控 value 时同步，避免在仅传 onChange 时用 {} 覆盖默认 state 导致多余 onChange）
  useEffect(() => {
    if (columnsState?.value !== undefined) {
      counter.setColumnsMap(columnsState.value);
    }
  }, [columnsState?.value]);

  counter.propsRef.current = props as ProTableProps<unknown, unknown, unknown>;

  /** 可编辑行的相关配置 */
  const editableUtils = useEditableArray<T>({
    ...props.editable,
    tableName: props.name,
    dateFormatter: props.editable?.dateFormatter ?? props.dateFormatter,
    getRowKey,
    childrenColumnName: props.expandable?.childrenColumnName || 'children',
    dataSource: action.dataSource || [],
    setDataSource: (data) => {
      props.editable?.onValuesChange?.(undefined, data);
      action.setDataSource(data);
    },
  });

  // ============================ Render ============================
  const { token } = proTheme?.useToken();

  if (
    process.env.NODE_ENV !== 'production' &&
    props.expandable?.expandedRowRender
  ) {
    // #9616 树形数据与 expandedRowRender 不兼容（antd Table 限制）：
    // 树形行展开会与嵌套子表行冲突，expandedRowRender 返回空时仍可能
    // 生成占位 tr/td。提前给出明确警告，避免难以排查的布局错乱
    const hasTreeData = (action.dataSource || []).some(
      (row) =>
        ((row as Record<string, unknown[]>)[
          props.expandable?.childrenColumnName ?? 'children'
        ]?.length ?? 0) > 0,
    );
    if (hasTreeData) {
      noteOnce(
        false,
        '`expandedRowRender` 与树形数据（children）不兼容，嵌套展开会产生空白行或布局错乱。请改用 `Table.EXPAND_COLUMN` 或在 dataSource 层拆分子表。',
      );
    }
  }

  /** 绑定 action */
  useActionType(actionRef, action, {
    nativeElement: counter.rootDomRef?.current || undefined,
    focus: () => {
      // 聚焦到表格根元素
      counter.rootDomRef?.current?.focus();
    },
    fullScreen: () => {
      if (!counter.rootDomRef?.current || !document.fullscreenEnabled) {
        return;
      }
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        counter.rootDomRef?.current.requestFullscreen();
      }
    },
    onCleanSelected: () => {
      // 清空选中行
      onCleanSelected();
    },
    resetAll: () => {
      // 清空选中行
      onCleanSelected();

      // 清空 toolbar 搜索
      counter.setKeyWords(undefined);
      // 重置页码
      action.setPageInfo({
        current: 1,
      });

      // 重置绑定筛选值
      setProFilter(defaultProFilter);
      // 重置绑定排序值
      setProSort(defaultProSort);

      // 重置表单
      formRef?.current?.resetFields();

      // 同步更新请求参数，避免 resetFields 后请求仍使用旧的 formSearch
      const resetValues =
        formRef?.current?.getFieldsFormatValue?.(true) ??
        formRef?.current?.getFieldsValue?.(true) ??
        {};
      const nextSearch = beforeSearchSubmit
        ? beforeSearchSubmit(resetValues)
        : resetValues;
      setFormSearchWithRef(nextSearch ?? {});
    },
    getSortFilter: () => ({ sort: proSort, filter: proFilter }),
    editableUtils,
    scrollTo: (arg) =>
      antTableRef.current?.scrollTo?.(
        typeof arg === 'number' ? { top: arg } : arg,
      ),
  });

  /** 同步 action */
  counter.setAction(actionRef.current);

  const tableColumn = useTableColumns<T>(
    propsColumns as import('./typing').ProColumns<T>[],
    {
      counter,
      columnEmptyText,
      type,
      editableUtils,
      editableConfig: !!props.editable,
      marginSM: token.marginSM,
      rowKey: rowKey ?? 'id',
      childrenColumnName: props.expandable?.childrenColumnName ?? 'children',
      proFilter,
      proSort,
    },
  );
  /** 同步 Pagination，支持受控的 页码 和 pageSize */
  useDeepCompareEffect(() => {
    const { pageInfo } = action;
    const { current = pageInfo?.current, pageSize = pageInfo?.pageSize } =
      propsPagination || {};
    if (
      propsPagination &&
      (current || pageSize) &&
      (pageSize !== pageInfo?.pageSize || current !== pageInfo?.current)
    ) {
      action.setPageInfo({
        pageSize: pageSize || pageInfo.pageSize,
        current: current || pageInfo.current,
      });
    }
  }, [
    propsPagination && propsPagination.pageSize,
    propsPagination && propsPagination.current,
  ]);

  /** LightFilter/CompactFilter（内联筛选）时工具栏把 search 插到左侧 */
  // type="form" 是普通表单模式（与 getFormCompetent 一致不启用内联筛选），
  // toolBarRender={false} 时工具栏不渲染，内联筛选需回退独立 searchNode，
  // 否则筛选框与首屏请求都会消失。
  const isInlineFilter: boolean =
    type !== 'form' &&
    toolBarRender !== false &&
    search !== false &&
    (search?.filterType === 'light' || search?.filterType === 'compact');

  const onFormSearchSubmit = useRefFunction(
    <Y extends ParamsType>(values: Y): void => {
      // 自定义节点不走内置 keyword 合并逻辑，直接提交表单值
      if (options && options.search && React.isValidElement(options.search)) {
        setFormSearchWithRef(values);
        return;
      }
      // 判断search.onSearch返回值决定是否更新formSearch
      if (options && options.search) {
        const { name = 'keyword' } = (
          options.search === true ? {} : options.search
        ) as { name?: string };

        /** 如果传入的 onSearch 返回值为 false，则不要把options.search.name对应的值set到formSearch */
        const success = (options.search as OptionSearchProps)?.onSearch?.(
          counter.keyWords!,
        );

        if (success !== false) {
          setFormSearchWithRef({
            ...values,
            [name]: counter.keyWords,
          });
          return;
        }
      }

      setFormSearchWithRef(values);
    },
  );

  const loading = useMemo(() => {
    if (typeof action.loading === 'object') {
      return action.loading?.spinning || false;
    }
    return action.loading;
  }, [action.loading]);

  const searchNode = (
    <TableSearch<T, U, ValueType>
      search={search}
      type={type}
      pagination={pagination}
      beforeSearchSubmit={beforeSearchSubmit}
      actionRef={actionRef}
      columns={propsColumns}
      onFormSearchSubmit={onFormSearchSubmit}
      ghost={ghost}
      onReset={props.onReset}
      onSubmit={props.onSubmit}
      loading={!!loading}
      manualRequest={manualRequest}
      form={props.form}
      formRef={formRef}
      cardBordered={props.cardBordered}
      dateFormatter={props.dateFormatter}
      searchFormRender={searchFormRender}
      proTableProps={props}
    />
  );

  const hideToolbar = useMemo(
    () =>
      options === false &&
      !headerTitle &&
      !toolBarRender &&
      !toolbar &&
      !isInlineFilter,
    [options, headerTitle, toolBarRender, toolbar, isInlineFilter],
  );

  const toolbarDom = (
    <TableToolbar<T>
      toolBarRender={toolBarRender}
      headerTitle={headerTitle}
      hideToolbar={hideToolbar}
      selectedRows={selectedRows}
      selectedRowKeys={selectedRowKeys}
      tableColumn={tableColumn}
      tooltip={tooltip}
      toolbar={{
        ...toolbar,
        style: toolbar?.style,
      }}
      isInlineFilter={isInlineFilter}
      searchNode={searchNode}
      options={options}
      optionsRender={optionsRender}
      actionRef={actionRef}
      setFormSearch={setFormSearchWithRef}
      formSearch={formSearch}
    />
  );

  const alertDom = useAlertDom<T>({
    propsRowSelection,
    selectedRowKeys,
    selectedRows,
    onCleanSelected,
    tableAlertOptionRender: rest.tableAlertOptionRender,
    tableAlertRender,
  });

  const mergedDataSource = useMemo(() => {
    return getEditableDataSource<T>({
      dataSource: action.dataSource,
      editableUtils,
      pagination,
      getRowKey,
      childrenColumnName: props.expandable?.childrenColumnName || 'children',
    });
  }, [
    action.dataSource,
    editableUtils?.newLineRecord,
    getRowKey,
    pagination,
    props.expandable?.childrenColumnName,
  ]);

  const {
    tableColumnWithRowSpan,
    effectiveMergeDescriptors,
    setCapturedPageData,
    setHasActiveLocalOrder,
  } = useRowSpan(
    props,
    propsColumns,
    action,
    mergedDataSource,
    pagination,
    tableColumn,
    editableUtils,
  );
  const columns = useMemo(() => {
    type Columns = typeof tableColumnWithRowSpan;
    const loopFilter = (items: Columns): Columns =>
      items.flatMap((item) => {
        const key = genColumnKey(item.key, item.index);
        if (counter.columnsMap?.[key]?.show === false) return [];
        const children = (item as { children?: Columns }).children;
        return children
          ? [{ ...item, children: loopFilter(children) }]
          : [item];
      });
    return loopFilter(tableColumnWithRowSpan);
  }, [counter.columnsMap, tableColumnWithRowSpan]);

  const filterIndex = useMemo(
    () =>
      indexFilterColumns(
        flattenColumns(columns).filter((column) => !!column.filters),
      ),
    [columns],
  );

  const onSortChange = useCallback(
    (sortConfig?: Record<string, SortOrder>) => {
      if (isEqual(sortConfig, proSort)) return;
      setProSort(sortConfig ?? {});
    },
    [proSort],
  );

  const onFilterChange = useCallback(
    (filterConfig: Record<string, FilterValue>) => {
      if (isEqual(filterConfig, proFilter)) return;
      setProFilter(filterConfig ?? {});
    },
    [proFilter],
  );

  const handleTableChange = useCallback(
    (
      changePagination: TablePaginationConfig,
      filters: Record<string, AntFilterValue | null>,
      sorter: SorterResult<T> | SorterResult<T>[],
      extra: TableCurrentDataSource<T>,
    ) => {
      rest.onChange?.(changePagination, filters, sorter, extra);

      const serverFilter = getServerFilterResult(filters, filterIndex);

      // 仅开启自动合并时才捕获排序/筛选后的真实渲染数据（#9770,注意 antd 的
      // currentDataSource 不含分页切片,合并计算侧会再按当前页切片）;
      // base 用引用稳定的 action.dataSource,数据源更新后捕获自动失效
      if (effectiveMergeDescriptors.length > 0 && extra?.currentDataSource) {
        setCapturedPageData({
          data: extra.currentDataSource,
          base: action.dataSource,
        });

        // 记录是否存在激活的本地排序/筛选:捕获失效(数据刷新)时源数据顺序
        // 与显示顺序不一致,合并计算将跳过该页(见 mergePageData)
        const sorterList = Array.isArray(sorter) ? sorter : [sorter];
        const localSortActive = sorterList.some(
          (item) =>
            item?.order != null &&
            item?.column?.sorter != null &&
            isLocalSorter(item.column.sorter),
        );
        const localFilterActive = Object.entries(filters).some(
          ([key, value]) =>
            value != null &&
            (!Array.isArray(value) || value.length > 0) &&
            filterIndex.get(key) === undefined,
        );
        setHasActiveLocalOrder(localSortActive || localFilterActive);
      }

      onFilterChange(omitUndefined(serverFilter) ?? {});

      const serverSorter = getServerSorterResult(sorter);
      onSortChange(omitUndefined(serverSorter));
    },
    [
      onFilterChange,
      onSortChange,
      rest.onChange,
      filterIndex,
      effectiveMergeDescriptors,
      action.dataSource,
    ],
  );

  /** 拆分 memo：仅当对应维度变化时更新引用；合并结果仍受 `...rest` 引用变化影响（父组件每次 render 常为新的 rest 对象） */
  const tableLayoutProps = useMemo(
    () => ({
      size: counter.tableSize,
      className: tableClassName,
      style: tableStyle,
    }),
    [counter.tableSize, tableClassName, tableStyle],
  );

  const expandable = useRequestExpansion(
    rest,
    mergedDataSource,
    tableRowKey,
    !!request,
  );
  const tableDataProps = useMemo(
    () => ({
      loading: action.loading,
      dataSource: mergedDataSource,
      expandable,
      pagination,
    }),
    [action.loading, mergedDataSource, expandable, pagination],
  );

  const tableColumnInteractionProps = useMemo(
    () => ({
      columns,
      rowSelection,
      onChange: handleTableChange,
    }),
    [columns, rowSelection, handleTableChange],
  );

  const mergedTableProps = useMemo(
    () => ({
      ...rest,
      ...tableLayoutProps,
      ...tableDataProps,
      ...tableColumnInteractionProps,
    }),
    [rest, tableLayoutProps, tableDataProps, tableColumnInteractionProps],
  );

  const notNeedCardDom = search === false && hideToolbar;

  /**
   * #9082 rc-table 仅在 fixHeader（设置了 scroll.y）分支调用用户 onScroll，
   * 无 scroll.y 时唯一表格容器的原生滚动事件不会透传。
   * 这里在外层用捕获相监听（scroll 不冒泡但可捕获），仅对水平滚动生效，
   * 避免与 rc-table 内部的 onBodyScroll 重复触发。
   */
  const needsScrollCapture = Boolean(onScroll) && !props.scroll?.y;

  const getBaseTableDom = () => (
    <GridContext.Provider value={tableGridContextValue}>
      {needsScrollCapture ? (
        <div
          style={{ display: 'contents' }}
          onScrollCapture={(e) => {
            // 只转发水平滚动（rc-table 内部已处理纵向场景）
            if (
              (e.target as HTMLElement).scrollWidth >
              (e.target as HTMLElement).clientWidth
            ) {
              onScroll?.(e as unknown as React.UIEvent<HTMLDivElement>);
            }
          }}
        >
          <Table<T> {...mergedTableProps} rowKey={rowKey} ref={antTableRef} />
        </div>
      ) : (
        <Table<T> {...mergedTableProps} rowKey={rowKey} ref={antTableRef} />
      )}
    </GridContext.Provider>
  );

  const tableDom = props.tableViewRender
    ? props.tableViewRender({ ...mergedTableProps }, getBaseTableDom)
    : getBaseTableDom();

  const tableContentDom =
    props.editable && !isEditorTable ? (
      <>
        {toolbarDom}
        {alertDom}
        <ProForm
          {...props.editable.formProps}
          formRef={props.editable.formProps?.formRef}
          component={false}
          form={props.editable.form}
          onValuesChange={editableUtils.onValuesChange}
          key="table"
          submitter={false}
          omitNil={false}
          dateFormatter={props.dateFormatter}
        >
          {tableDom}
        </ProForm>
      </>
    ) : (
      <>
        {toolbarDom}
        {alertDom}
        {tableDom}
      </>
    );

  const cardBodyStyle = getTableCardBodyStyle({
    propsCardProps: cardProps,
    notNeedCardDom,
    name: props.name,
    hideToolbar,
    toolbarDom,
  });

  /** ProTable：有搜索/工具栏/标题时使用卡片包裹；可编辑表格（name）不包裹 */
  /** ProList：始终使用卡片包裹（除非 cardProps 为 false） */
  const useCard = useMemo(() => {
    const useCardForTable =
      cardProps !== false && !props.name && !notNeedCardDom;
    const useCardForList = cardProps !== false && type === 'list';
    return useCardForTable || useCardForList;
  }, [cardProps, props.name, type, notNeedCardDom]);

  const resolvedCardProps = cardProps === false ? {} : (cardProps ?? {});

  const tableAreaDom = useCard ? (
    <ProCard
      {...resolvedCardProps}
      ghost={ghost}
      // 未配置时回退到 cardProps.variant / ConfigProvider.card.variant
      variant={resolveTableCardVariant(
        'table',
        cardBordered,
        resolvedCardProps.variant,
        cardConfig?.variant,
      )}
      styles={{
        body: {
          ...cardBodyStyle,
          ...(resolvedCardProps.styles?.body ?? {}),
        },
        header: resolvedCardProps.styles?.header,
      }}
    >
      {tableContentDom}
    </ProCard>
  ) : (
    tableContentDom
  );

  const renderTable = () => {
    if (props.tableRender) {
      return props.tableRender(props, tableAreaDom!, {
        toolbar: toolbarDom || undefined,
        alert: alertDom || undefined,
        table: tableDom || undefined,
      });
    }
    return tableAreaDom;
  };

  const proTableDom = (
    <div
      className={clsx(className, {
        [`${defaultClassName}-polling`]: action.pollingLoading,
      })}
      style={style}
      ref={counter.rootDomRef}
      data-testid="pro-table"
    >
      {isInlineFilter ? null : searchNode}
      {type !== 'form' && props.tableExtraRender && (
        <div className={clsx(className, `${defaultClassName}-extra`)}>
          {props.tableExtraRender(props, action.dataSource || [])}
        </div>
      )}
      {type !== 'form' && renderTable()}
    </div>
  );

  if (!options || !options?.fullScreen) {
    return wrapSSR(proTableDom);
  }
  return wrapSSR(
    <ConfigProvider
      getPopupContainer={() => {
        return (counter.rootDomRef.current || document.body) as HTMLElement;
      }}
    >
      {proTableDom}
    </ConfigProvider>,
  );
};

/**
 * 🏆 Use Ant Design Table like a Pro! 更快 更好 更方便
 *
 * @param props
 */
const ProviderTableContainer = <
  DataType extends object,
  Params extends ParamsType = ParamsType,
  ValueType = 'text',
>(
  props: ProTableProps<DataType, Params, ValueType>,
) => {
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);

  const ErrorComponent =
    props.ErrorBoundary === false
      ? React.Fragment
      : props.ErrorBoundary || ErrorBoundary;

  const context = useContext(ProConfigContext);
  // Keep this context value stable across parent/keepalive renders. Recreating
  // the map invalidates every ProField consumer in an already mounted table.
  const mergedValueTypeMap = useMemo(
    () => mergeWithBuiltinValueTypeMap(context.valueTypeMap),
    [context.valueTypeMap],
  );
  return (
    <TableProvider
      initValue={{
        ...props,
        columnsState: props.columnsState,
        columns: props.columns,
        onSizeChange: props.onSizeChange,
        size: props.size || undefined,
        defaultSize: props.defaultSize || undefined,
      }}
    >
      <ProConfigProvider valueTypeMap={mergedValueTypeMap} needDeps>
        <ErrorComponent>
          <ProTable<DataType, Params, ValueType>
            defaultClassName={`${getPrefixCls('pro-table')}`}
            {...props}
          />
        </ErrorComponent>
      </ProConfigProvider>
    </TableProvider>
  );
};

const TableSummary: typeof Table.Summary = Table.Summary;
ProviderTableContainer.Summary = TableSummary;

export default ProviderTableContainer;
