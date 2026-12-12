import { Summary } from '@rc-component/table';
import { noteOnce, useControlledState } from '@rc-component/util';
import type { TablePaginationConfig } from 'antd';
import { ConfigProvider, Table } from 'antd';
import type {
  FilterValue as AntFilterValue,
  SorterResult,
} from 'antd/es/table/interface';
import type {
  GetRowKey,
  SortOrder,
  TableCurrentDataSource,
} from 'antd/lib/table/interface';
import { clsx } from 'clsx';
import isEmpty from 'es-toolkit/compat/isEmpty';
import isEqual from 'es-toolkit/compat/isEqual';
import React, {
  Key,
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
  editableRowByKey,
  ErrorBoundary,
  omitUndefined,
  recordKeyToString,
  stringify,
  useDeepCompareEffect,
  useDeepCompareEffectDebounce,
  useEditableArray,
  useRefFunction,
} from '../utils';
import Alert from './components/Alert';
import { TableContext, TableProvider } from './Store/Provide';
import { useStyle } from './style';
import { TableSearch } from './TableSearch';
import { TableToolbar } from './TableToolbar';
import type {
  FilterValue,
  OptionSearchProps,
  PageInfo,
  ProTableProps,
  RequestData,
  TableRowSelection,
  UseFetchDataAction,
} from './typing';
import useFetchData from './useFetchData';
import {
  flattenColumns,
  genColumnKey,
  getServerFilterResult,
  getServerSorterResult,
  isLocalFilter,
  isLocalSorter,
  mergePagination,
  parseServerDefaultColumnConfig,
  resolveTableCardVariant,
  useActionType,
} from './utils';
import { columnSort } from './utils/columnSort';
import {
  genProColumnToColumn,
  type TableColumnContext,
} from './utils/genProColumnToColumn';
import {
  calcRowSpanMap,
  resolveMergeFieldDescriptors,
  wrapColumnsWithRowSpan,
  type MergeFieldDescriptor,
} from './utils/mergeCellSpan';

/** 空合并字段描述符：共享引用，避免树形数据跳过时 memo 引用抖动 */
const EMPTY_MERGE_FIELD_DESCRIPTORS: MergeFieldDescriptor<any>[] = [];

const tableGridContextValue = {
  grid: false,
  colProps: undefined,
  rowProps: undefined,
} as const;

function getEditableDataSource<T>({
  dataSource,
  editableUtils,
  pagination,
  getRowKey,
  childrenColumnName,
}: {
  dataSource: readonly T[] | undefined;
  editableUtils: {
    newLineRecord?: {
      options?: {
        position?: 'top' | 'bottom' | string;
        parentKey?: React.Key | React.Key[];
        recordKey?: React.Key | React.Key[];
      };
      defaultValue?: T;
    };
  };
  pagination: ProTableProps<T, any, any>['pagination'];
  getRowKey: GetRowKey<any>;
  childrenColumnName?: string;
}): T[] {
  const baseData = Array.isArray(dataSource) ? [...dataSource] : [];
  const newLineConfig = editableUtils?.newLineRecord;
  const defaultValue = newLineConfig?.defaultValue;

  if (!newLineConfig || !defaultValue) {
    return baseData;
  }

  const { options: newLineOptions } = newLineConfig;
  const childrenName = childrenColumnName || 'children';

  if (newLineOptions?.parentKey != null) {
    const newRow = {
      ...defaultValue,
      map_row_parentKey: recordKeyToString(
        newLineOptions.parentKey,
      )?.toString(),
    };
    const actionProps = {
      data: baseData,
      getRowKey,
      row: newRow,
      key: newLineOptions?.recordKey ?? getRowKey(newRow as T, -1),
      childrenColumnName: childrenName,
    };

    return editableRowByKey(
      actionProps,
      newLineOptions?.position === 'top' ? 'top' : 'update',
    );
  }

  if (newLineOptions?.position === 'top') {
    return [defaultValue, ...baseData];
  }

  const pageConfig =
    pagination && typeof pagination === 'object' ? pagination : undefined;

  if (pageConfig?.current && pageConfig?.pageSize) {
    if (pageConfig.pageSize > baseData.length) {
      baseData.push(defaultValue);
      return baseData;
    }
    const insertIndex = pageConfig.current * pageConfig.pageSize - 1;
    baseData.splice(insertIndex, 0, defaultValue);
    return baseData;
  }

  baseData.push(defaultValue);
  return baseData;
}

function getTableCardBodyStyle({
  propsCardProps,
  notNeedCardDom,
  name,
  hideToolbar,
  toolbarDom,
}: {
  propsCardProps: ProTableProps<any, any, any>['cardProps'];
  notNeedCardDom: boolean;
  name: ProTableProps<any, any, any>['name'];
  hideToolbar: boolean;
  toolbarDom: React.ReactNode;
}): React.CSSProperties {
  // cardProps === false 或存在 name 的场景不需要额外 padding 处理
  if (propsCardProps === false || notNeedCardDom || !!name) {
    return {};
  }

  // 显式隐藏 toolbar 时，统一不留 padding（避免误用 paddingBlockStart）
  if (hideToolbar) {
    return { padding: 0 };
  }

  // 有 toolbar 的场景，需要让 ProCard body 顶部与 toolbar 对齐
  if (toolbarDom) {
    return { paddingBlockStart: 0 };
  }

  return { padding: 0 };
}

function useRowKey<T>({
  rowKey,
  name,
}: {
  rowKey: ProTableProps<T, any, any>['rowKey'];
  name: ProTableProps<T, any, any>['name'];
}): GetRowKey<any> {
  return useMemo(() => {
    if (typeof rowKey === 'function') {
      return rowKey;
    }
    return (record: T, index?: number) => {
      if (index === -1) {
        return (record as any)?.[rowKey as string];
      }
      if (name) {
        return index?.toString();
      }
      return (record as any)?.[rowKey as string] ?? index?.toString();
    };
  }, [name, rowKey]);
}

function useMergedPagination<T>({
  propsPagination,
  action,
  intl,
  request,
  type,
}: {
  propsPagination: ProTableProps<T, any, any>['pagination'];
  action: UseFetchDataAction<T>;
  intl: ReturnType<typeof useIntl>;
  request: ProTableProps<T, any, any>['request'];
  type: ProTableProps<T, any, any>['type'];
}): ProTableProps<T, any, any>['pagination'] {
  return useMemo(() => {
    const newPropsPagination =
      propsPagination === false ? false : { ...(propsPagination || {}) };
    const pageConfig = {
      ...action.pageInfo,
      setPageInfo: ({
        pageSize = action.pageInfo.pageSize,
        current = action.pageInfo.current,
      }: Partial<PageInfo>) => {
        const { pageInfo } = action;
        if (pageSize === pageInfo.pageSize || pageInfo.current === 1) {
          action.setPageInfo({ pageSize, current });
          return;
        }

        if (request) action.setDataSource([]);
        action.setPageInfo({
          pageSize,
          current: type === 'list' ? current : 1,
        });
      },
    };
    if (request && newPropsPagination) {
      delete newPropsPagination.onChange;
      delete newPropsPagination.onShowSizeChange;
    }
    return mergePagination<T>(
      newPropsPagination as TablePaginationConfig | false | undefined,
      pageConfig,
      intl,
    );
  }, [action, intl, propsPagination, request, type]);
}

function useAlertDom<T extends Record<string, any>>({
  propsRowSelection,
  selectedRowKeys,
  selectedRows,
  onCleanSelected,
  tableAlertOptionRender,
  tableAlertRender,
}: {
  propsRowSelection: ProTableProps<T, any, any>['rowSelection'];
  selectedRowKeys: (string | number | Key)[] | undefined;
  selectedRows: T[];
  onCleanSelected: () => void;
  tableAlertOptionRender: ProTableProps<T, any, any>['tableAlertOptionRender'];
  tableAlertRender: ProTableProps<T, any, any>['tableAlertRender'];
}): React.ReactNode {
  if (propsRowSelection === false) {
    return null;
  }
  return (
    <Alert<T>
      selectedRowKeys={selectedRowKeys!}
      selectedRows={selectedRows}
      onCleanSelected={onCleanSelected}
      alertOptionRender={tableAlertOptionRender}
      alertInfoRender={tableAlertRender}
      alwaysShowAlert={propsRowSelection?.alwaysShowAlert}
    />
  );
}

const emptyObj = {} as Record<string, any>;

const ProTable = <
  T extends Record<string, any>,
  U extends ParamsType,
  ValueType,
>(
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
    postData,
    ghost,
    pagination: propsPagination,
    actionRef: propsActionRef,
    toolBarRender,
    optionsRender,
    onLoad,
    onRequestError,
    style,
    cardProps,
    tableStyle,
    tableClassName,

    options,
    search,
    name: isEditorTable,
    onLoadingChange,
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
    polling,
    tooltip,
    revalidateOnFocus = false,
    searchFormRender,
    onScroll,
    mergeFields,
    ...rest
  } = props;
  const { wrapSSR, hashId } = useStyle(props.defaultClassName);

  // 表格卡片未配置 cardBordered / cardProps.variant 时的回退来源
  const { card: cardConfig } = useContext(ConfigProvider.ConfigContext);

  const className = clsx(defaultClassName, propsClassName, hashId);

  /** 通用的来操作子节点的工具类 */
  const actionRef = useRef<ActionType>();
  // antd Table 实例 ref（仅用于转发 scrollTo 能力）
  const antTableRef = useRef<any>(null);

  const defaultFormRef = useRef();
  const formRef = propRef || defaultFormRef;

  useImperativeHandle(propsActionRef, () => actionRef.current);

  /** 单选多选的相关逻辑 */
  const [selectedRowKeys, setSelectedRowKeys] = useControlledState<
    (string | number)[] | Key[] | undefined
  >(
    propsRowSelection
      ? propsRowSelection?.defaultSelectedRowKeys || []
      : undefined,
    propsRowSelection ? propsRowSelection.selectedRowKeys : undefined,
  );

  const [formSearch, setFormSearch] = useState<Record<string, any> | undefined>(
    () => {
      // 如果手动模式，或者 search 不存在的时候设置为 undefined
      // undefined 就不会触发首次加载
      if (manualRequest || search !== false) {
        return undefined;
      }
      return {};
    },
  );

  /**
   * `actionRef.current?.reset()` 会在同一事件循环里同步调用 `action.reload()`。
   * 由于 React state 更新是异步的，如果仅 setState，reload 可能仍读取到旧的 formSearch。
   * 使用 ref 作为请求参数的同步来源，保证 reset/toolbar 等场景下参数与表单展示一致。
   */
  const formSearchRef = useRef<Record<string, any> | undefined>(formSearch);
  const setFormSearchWithRef = useRefFunction(
    (next: React.SetStateAction<Record<string, any> | undefined>) => {
      const nextValue =
        typeof next === 'function' ? next(formSearchRef.current) : next;
      formSearchRef.current = nextValue;
      setFormSearch(nextValue);
    },
  );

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

  /** 需要初始化 不然默认可能报错 这里取了 defaultCurrent 和 current 为了保证不会重复刷新 */
  const fetchPagination =
    typeof propsPagination === 'object'
      ? propsPagination
      : { defaultCurrent: 1, defaultPageSize: 20, pageSize: 20, current: 1 };

  const counter = useContext(TableContext);

  // 设置 name 到 store 中，里面用了 ref ，所以不用担心直接 set
  // 注意：必须在 render 阶段同步 set，否则首次渲染时 cellRenderToFromItem 拿不到 prefixName，
  // 会走到非 name 分支，导致 form 字段路径错乱（详见 protable-editable-onsave-record 测试）
  counter.setPrefixName(props.name);

  // ============================ useFetchData ============================
  const fetchData = useMemo(() => {
    if (!request) return undefined;
    return async (pageParams?: Record<string, any>) => {
      const actionParams = {
        ...(pageParams || {}),
        ...(formSearchRef.current || {}),
        ...params,
      };

      delete actionParams._timestamp;
      const response = await request(
        actionParams as unknown as U,
        proSort,
        proFilter,
      );
      return response as RequestData<T>;
    };
  }, [params, proFilter, proSort, request]);

  const action = useFetchData(fetchData, defaultData, {
    pageInfo: propsPagination === false ? false : fetchPagination,
    loading: props.loading,
    dataSource: props.dataSource,
    onDataSourceChange: props.onDataSourceChange,
    onLoad,
    onLoadingChange,
    onRequestError,
    postData,
    revalidateOnFocus,
    // #9106 自定义查询表单（searchFormRender）可能不渲染内置 FormRender，
    // formSearch 永远为 undefined 会让 manual 一直为 true，首屏查询被跳过。
    // 该场景下首屏直接以空筛选请求（用户仍可通过 formRef/actionRef.reload 触发）
    manual: !searchFormRender && formSearch === undefined,
    polling,
    effects: [
      stringify(params),
      stringify(formSearch),
      stringify(proFilter),
      stringify(proSort),
    ],
    debounceTime: props.debounceTime,
    onPageInfoChange: (pageInfo) => {
      if (!propsPagination || !fetchData) return;

      // 总是触发一下 onChange 和  onShowSizeChange
      // 目前只有 List 和 Table 支持分页, List 有分页的时候打断 Table 的分页
      propsPagination?.onChange?.(pageInfo.current, pageInfo.pageSize);
      propsPagination?.onShowSizeChange?.(pageInfo.current, pageInfo.pageSize);
    },
  });
  // ============================ END ============================

  /**
   * 聚焦的时候重新请求数据，这样可以保证数据都是最新的。
   *
   * 旧实现的两个闭包陷阱：
   *  1. effect 依赖为 `[]`，但回调里引用了 `props.manualRequest / props.request /
   *     revalidateOnFocus / props.form?.ignoreRules / action.reload` 五个会变的值。
   *     一旦用户运行时把 `revalidateOnFocus` 从 false 改成 true，由于 listener
   *     是首次 render 绑定的，永远走旧的 if 拒绝；
   *  2. `action.reload` 是 useFetchData 每次 render 重建的闭包，listener 抓到的
   *     永远是首次 render 的旧 reload，引用旧的 pageInfo/formSearch。
   *
   * 修复策略：把判定条件 + reload 调用都包到 useRefFunction 里 —— ref function
   * 引用稳定但内部读取永远是最新值。effect 依赖保持 `[]`，listener 也只绑/解绑
   * 一次，不需要重复 add/remove。
   */
  const onVisibilityChange = useRefFunction(() => {
    if (document.visibilityState !== 'visible') return;
    if (
      props.manualRequest ||
      !props.request ||
      !revalidateOnFocus ||
      props.form?.ignoreRules
    ) {
      return;
    }
    action.reload();
  });
  useEffect(() => {
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [onVisibilityChange]);

  /** SelectedRowKeys受控处理selectRows */
  const preserveRecordsRef = React.useRef(new Map<any, T>());

  // ============================ RowKey ============================
  const getRowKey = useRowKey<T>({ rowKey, name: props.name });

  useEffect(() => {
    if (!action.dataSource?.length) {
      return;
    }
    action.dataSource.forEach((data) => {
      const dataRowKey = getRowKey(data, -1);
      preserveRecordsRef.current.set(dataRowKey, data);
    });
  }, [action.dataSource, getRowKey]);

  /** 页面编辑的计算 */
  const pagination = useMergedPagination<T>({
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
      !isEmpty(params) &&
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

  /** 清空所有的选中项 */
  const onCleanSelected = useRefFunction(() => {
    if (propsRowSelection && propsRowSelection.onChange) {
      propsRowSelection.onChange([], [], {
        type: 'none',
      });
    }
    setSelectedRowKeys([]);
  });

  counter.propsRef.current = props as ProTableProps<any, any, any>;

  /** 可编辑行的相关配置 */
  const editableUtils = useEditableArray<any>({
    ...props.editable,
    tableName: props.name,
    dateFormatter: props.editable?.dateFormatter ?? props.dateFormatter,
    getRowKey,
    childrenColumnName: props.expandable?.childrenColumnName || 'children',
    dataSource: action.dataSource || [],
    setDataSource: (data) => {
      props.editable?.onValuesChange?.(undefined as any, data);
      action.setDataSource(data);
    },
  });

  // ============================ Render ============================
  const { token } = proTheme?.useToken();

  if (process.env.NODE_ENV !== 'production') {
    // #9616 树形数据与 expandedRowRender 不兼容（antd Table 限制）：
    // 树形行展开会与嵌套子表行冲突，expandedRowRender 返回空时仍可能
    // 生成占位 tr/td。提前给出明确警告，避免难以排查的布局错乱
    const hasTreeData = (action.dataSource || []).some(
      (row) =>
        row?.[props.expandable?.childrenColumnName ?? 'children']?.length > 0,
    );
    if (hasTreeData && props.expandable?.expandedRowRender) {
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
      setFormSearchWithRef((nextSearch ?? {}) as any);
    },
    getSortFilter: () => ({ sort: proSort, filter: proFilter }),
    editableUtils,
    scrollTo: (arg) => (antTableRef as any)?.current?.scrollTo?.(arg),
  });

  /** 同步 action */
  counter.setAction(actionRef.current);

  // ---------- 列计算相关 start  -----------------
  /** 表格是否开启行编辑，列生成上下文用其跳过非编辑表格的 onCell 包装 */
  const editableConfig = !!props.editable;

  const tableColumn = useMemo(() => {
    const columnContext: TableColumnContext<T> = {
      counter,
      columnEmptyText,
      type,
      editableUtils,
      editableConfig,
      marginSM: token.marginSM,
      rowKey: rowKey ?? 'id',
      childrenColumnName: props.expandable?.childrenColumnName ?? 'children',
      proFilter,
      proSort,
    };
    const generatedColumns = genProColumnToColumn<T>({
      columns: propsColumns,
      context: columnContext,
    });
    // Table.EXPAND_COLUMN / Table.SELECTION_COLUMN are identity markers used by
    // antd and therefore cannot be cloned just to attach a sortable index. Sort
    // regular columns, then put them back into the non-marker slots so explicit
    // marker positions in `columns` remain unchanged (#8913).
    const sortedRegularColumns = generatedColumns
      .filter(
        (column) =>
          column !== Table.EXPAND_COLUMN && column !== Table.SELECTION_COLUMN,
      )
      .sort(columnSort(counter.columnsMap ?? {}));
    let regularIndex = 0;
    return generatedColumns.map((column) => {
      if (
        column === Table.EXPAND_COLUMN ||
        column === Table.SELECTION_COLUMN
      ) {
        return column;
      }
      return sortedRegularColumns[regularIndex++];
    });
  }, [
    propsColumns,
    counter?.sortKeyColumns,
    counter?.columnsMap,
    columnEmptyText,
    type,
    editableUtils.editableKeys?.join(','),
    editableConfig,
    proFilter,
    proSort,
  ]);

  /** Table Column 变化的时候更新一下，这个参数将会用于渲染 */
  useDeepCompareEffectDebounce(
    () => {
      if (tableColumn && tableColumn.length > 0) {
        // 重新生成key的字符串用于排序
        const columnKeys = tableColumn.map((item) =>
          genColumnKey(item.key, item.index),
        );
        counter.setSortKeyColumns(columnKeys);
      }
    },
    [tableColumn],
    ['render', 'formItemRender'],
    100,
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

  /** 行选择相关的问题 */
  const handleRowSelectionChange = useCallback(
    (keys: React.Key[], rows: T[], info: any) => {
      if (propsRowSelection && propsRowSelection.onChange) {
        propsRowSelection.onChange(keys as any, rows, info);
      }
      setSelectedRowKeys(keys as any);
    },
    [propsRowSelection, setSelectedRowKeys],
  );

  const rowSelection = useMemo((): TableRowSelection | undefined => {
    if (propsRowSelection === false) return undefined;
    return {
      selectedRowKeys,
      ...propsRowSelection,
      onChange: handleRowSelectionChange,
    };
  }, [handleRowSelectionChange, propsRowSelection, selectedRowKeys]);

  /** LightFilter（轻量筛选）时工具栏把 search 插到左侧 */
  const isLightFilter: boolean =
    search !== false && search?.filterType === 'light';

  const onFormSearchSubmit = useRefFunction(
    <Y extends ParamsType>(values: Y): any => {
      // 自定义节点不走内置 keyword 合并逻辑，直接提交表单值
      if (options && options.search && React.isValidElement(options.search)) {
        setFormSearchWithRef(values);
        return;
      }
      // 判断search.onSearch返回值决定是否更新formSearch
      if (options && options.search) {
        const { name = 'keyword' } = (options.search === true
          ? {}
          : options.search) as { name?: string };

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

  const selectedRows = useMemo(
    () => selectedRowKeys?.map((key) => preserveRecordsRef.current?.get(key)),
    [action.dataSource, selectedRowKeys],
  ) as T[];

  const hideToolbar = useMemo(
    () =>
      options === false &&
      !headerTitle &&
      !toolBarRender &&
      !toolbar &&
      !isLightFilter,
    [options, headerTitle, toolBarRender, toolbar, isLightFilter],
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
      isLightFilter={isLightFilter}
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

  // ---------- 同值单元格纵向自动合并（autoMerge / mergeFields，#9770） start ----------
  /** 有序的合并字段描述符：mergeFields 顺序优先，autoMerge 列按列顺序补充 */
  const mergeFieldDescriptors = useMemo(
    () => resolveMergeFieldDescriptors<T>(propsColumns, mergeFields),
    [propsColumns, mergeFields],
  );

  /**
   * 树形数据（children）展开时子行 td 与父行跨行合并单元格冲突会导致列错位，
   * 与 antd 原生 rowSpan 的限制一致：检测到树形数据时跳过自动合并
   */
  const hasTreeDataForMerge = useMemo(
    () =>
      mergeFieldDescriptors.length > 0 &&
      (action.dataSource || []).some(
        (row) =>
          row?.[props.expandable?.childrenColumnName ?? 'children']?.length > 0,
      ),
    [
      mergeFieldDescriptors,
      action.dataSource,
      props.expandable?.childrenColumnName,
    ],
  );

  if (process.env.NODE_ENV !== 'production' && hasTreeDataForMerge) {
    noteOnce(
      false,
      '`autoMerge`/`mergeFields` 暂不支持树形数据（children）：展开子行与跨行合并单元格会冲突导致列错位，已跳过自动合并。请在 dataSource 层拆分子表或移除合并配置。',
    );
  }

  /** 实际生效的合并字段：树形数据下为空数组（跳过合并） */
  const effectiveMergeDescriptors = hasTreeDataForMerge
    ? EMPTY_MERGE_FIELD_DESCRIPTORS
    : mergeFieldDescriptors;

  // bordered 与合并逻辑正交,不默认开启;仅在 dev 环境给出推荐提示(#9770)
  if (
    process.env.NODE_ENV !== 'production' &&
    effectiveMergeDescriptors.length > 0 &&
    props.bordered === undefined
  ) {
    noteOnce(
      false,
      '已开启单元格自动合并(autoMerge/mergeFields)。合并区域无边框时视觉边界不完整,建议同时开启 `bordered` 全边框;如不需要可忽略本提示。',
    );
  }

  /**
   * antd Table onChange 回调的 extra.currentDataSource 是排序/筛选后的真实
   * 渲染数据。注意:antd 内部为 getFilterData(getSortData(rawData)),不含分页
   * 切片,因此命中捕获后仍需沿用前端分页切片逻辑。
   * 前端排序/筛选不会改变 action.dataSource,需借此重算合并信息;用 base 引用
   * 标记捕获时对应的数据快照,数据源更新后自动失效回退。
   * 注意 base 必须用 action.dataSource(受控 state,引用稳定)——pagination
   * 开启时 mergedDataSource 每次 render 都是新引用,会导致捕获永久失效
   */
  const [capturedPageData, setCapturedPageData] = useState<{
    data: readonly T[];
    base: readonly T[] | undefined;
  } | null>(null);

  /**
   * 是否存在激活的本地排序/筛选（antd 在客户端改变行顺序或行集合）。
   * 捕获失效（数据刷新）且本地排序/筛选激活时，显示顺序与源数据顺序不一致，
   * 无法保证合并正确，此时跳过该页合并而不是按过期顺序计算 rowSpan
   */
  const [hasActiveLocalOrder, setHasActiveLocalOrder] = useState(false);

  /**
   * 列配置层面即生效的本地排序/筛选（受控 sortOrder、defaultSortOrder、
   * 受控 filteredValue、defaultFilteredValue）：不经 onChange 就在首帧改变
   * 显示顺序或行集合，需并入合并保护条件。sortOrder 为 null 视为未启用排序
   */
  const hasLocalOrderFromColumns = useMemo(
    () =>
      flattenColumns(propsColumns).some((column) => {
        if (!column) return false;
        if (
          column.sorter &&
          isLocalSorter(column.sorter as any) &&
          (column.sortOrder ?? column.defaultSortOrder) != null
        ) {
          return true;
        }
        return !!(
          isLocalFilter(column.filters, column.onFilter) &&
          ((column.filteredValue ?? column.defaultFilteredValue)?.length ?? 0) >
            0
        );
      }),
    [propsColumns],
  );

  /** 合并保护条件:onChange 感知到的 + 列配置即生效的本地排序/筛选 */
  const hasLocalOrderActive = hasActiveLocalOrder || hasLocalOrderFromColumns;

  /** 参与合并计算的当前页数据：只合并当前页内连续同值 */
  const isPaginationEnabled = pagination !== false;
  const paginationCurrent = isPaginationEnabled ? pagination?.current : undefined;
  const paginationPageSize = isPaginationEnabled
    ? pagination?.pageSize
    : undefined;
  const paginationTotal = isPaginationEnabled ? pagination?.total : undefined;
  const mergePageData = useMemo<readonly T[]>(() => {
    if (effectiveMergeDescriptors.length === 0) return [];
    const captureValid =
      !!capturedPageData && capturedPageData.base === action.dataSource;
    // 捕获失效且本地排序/筛选激活：源数据顺序与显示顺序不一致，跳过本页合并
    if (!captureValid && hasLocalOrderActive) return [];
    // 捕获数据为排序/筛选后的全量数据,作为分页源;服务端 request 分页或
    // 未开启分页时直接使用,前端分页再按页码切片
    const source = captureValid ? capturedPageData.data : mergedDataSource;
    if (request || !isPaginationEnabled) return source;
    const current = paginationCurrent ?? 1;
    const pageSize = paginationPageSize ?? 20;
    // 与 antd pageData 语义对齐:数据量小于 total 且不超过 pageSize 时,
    // 视为调用方已按当前页提供数据(无 request 的手动服务端分页),不再切片,
    // 避免把当前页切空导致同值单元格丢失合并
    if (
      paginationTotal !== undefined &&
      source.length < paginationTotal &&
      source.length <= pageSize
    ) {
      return source;
    }
    return source.slice((current - 1) * pageSize, current * pageSize);
  }, [
    effectiveMergeDescriptors,
    capturedPageData,
    action.dataSource,
    mergedDataSource,
    request,
    isPaginationEnabled,
    paginationCurrent,
    paginationPageSize,
    paginationTotal,
    hasLocalOrderActive,
  ]);

  const rowSpanMap = useMemo(
    () =>
      calcRowSpanMap<T>(
        mergePageData,
        effectiveMergeDescriptors,
        // 可编辑表格：编辑中的行作为合并组断点，自身不参与合并，
        // 避免编辑行的单元格被 rowSpan=0 隐藏导致输入框不可见
        editableConfig
          ? (record, index) =>
              editableUtils.isEditable(record, index).isEditable
          : undefined,
      ),
    [
      mergePageData,
      effectiveMergeDescriptors,
      editableConfig,
      editableUtils.editableKeys?.join(','),
    ],
  );

  /** 注入 rowSpan 后的列：未开启合并时直接透传 tableColumn，零开销 */
  const tableColumnWithRowSpan = useMemo(() => {
    if (effectiveMergeDescriptors.length === 0) return tableColumn;
    return wrapColumnsWithRowSpan<T>(tableColumn, rowSpanMap);
  }, [tableColumn, rowSpanMap, effectiveMergeDescriptors]);
  // ---------- 同值单元格纵向自动合并 end ----------

  const columns = useMemo(() => {
    const loopFilter = (column: any[]): any[] => {
      return column
        .map((item) => {
          const columnKey = genColumnKey(item.key, item.index);
          const config = counter.columnsMap?.[columnKey];
          if (config && config.show === false) {
            return false;
          }
          if (item.children) {
            return {
              ...item,
              children: loopFilter(item.children),
            };
          }
          return item;
        })
        .filter(Boolean);
    };
    return loopFilter(tableColumnWithRowSpan);
  }, [counter.columnsMap, tableColumnWithRowSpan]);

  const useFilterColumns = useMemo(() => {
    const _columns: any[] = flattenColumns(columns);
    return _columns.filter((column) => !!column.filters);
  }, [columns]);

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

      const serverFilter = getServerFilterResult(filters, useFilterColumns);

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
            isLocalSorter(item.column.sorter as any),
        );
        const localFilterActive = Object.entries(filters).some(
          ([key, value]) =>
            value != null &&
            (!Array.isArray(value) || value.length > 0) &&
            !(key in serverFilter),
        );
        setHasActiveLocalOrder(localSortActive || localFilterActive);
      }

      onFilterChange(omitUndefined(serverFilter));

      const serverSorter = getServerSorterResult(sorter);
      onSortChange(omitUndefined(serverSorter));
    },
    [
      onFilterChange,
      onSortChange,
      rest.onChange,
      useFilterColumns,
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

  const tableDataProps = useMemo(
    () => ({
      loading: action.loading,
      dataSource: mergedDataSource,
      pagination,
    }),
    [action.loading, mergedDataSource, pagination],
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
          {...(props.editable.formProps as any)}
          formRef={props.editable.formProps?.formRef as any}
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
      // 未传 ghost 时回退到 cardProps.ghost
      ghost={ghost ?? resolvedCardProps.ghost}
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
      {isLightFilter ? null : searchNode}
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
        return (counter.rootDomRef.current ||
          document.body) as any as HTMLElement;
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
  DataType extends Record<string, any>,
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
        size: (props.size as any) || undefined,
        defaultSize: (props.defaultSize as any) || undefined,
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

ProviderTableContainer.Summary = Table.Summary as typeof Summary;

export default ProviderTableContainer;
