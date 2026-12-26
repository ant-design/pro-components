import type { TablePaginationConfig } from 'antd';
import type {
  FilterValue as AntFilterValue,
  SorterResult,
  SortOrder,
} from 'antd/lib/table/interface';
import { isEqual } from 'es-toolkit/predicate';
import type React from 'react';
import { type ReactElement, Key } from 'react';
import type { ProCardProps } from '../../card';
import type { IntlType } from '../../provider';
import type {
  ActionType,
  Bordered,
  BorderedType,
  FilterValue,
  ProColumns,
  ProColumnType,
  ProSorter,
  ProTablePaginationConfig,
  UseFetchDataAction,
} from '../typing';

/**
 * 合并用户 props 和 预设的 props
 *
 * @param pagination
 * @param action
 * @param intl
 */
export function mergePagination<T>(
  pagination: ProTablePaginationConfig | boolean | undefined,
  pageInfo: UseFetchDataAction<T>['pageInfo'] & {
    setPageInfo: UseFetchDataAction<T>['setPageInfo'];
  },
  intl: IntlType,
): TablePaginationConfig | false | undefined {
  if (pagination === false) {
    return false;
  }
  const { total, current, pageSize, nextToken, setPageInfo } = pageInfo;
  const defaultPagination: ProTablePaginationConfig =
    typeof pagination === 'object' ? pagination : {};

  if (defaultPagination.type === 'cursor') {
    const {
      type: _type,
      itemRender,
      onChange,
      ...cursorPagination
    } = defaultPagination;
    return {
      ...cursorPagination,
      current,
      pageSize,
      showQuickJumper: false,
      showSizeChanger: false,
      showTotal: undefined,
      total: current * pageSize + (nextToken ? 1 : 0),
      itemRender: (page, itemType, element) => {
        if (itemType !== 'prev' && itemType !== 'next') return null;
        return itemRender?.(page, itemType, element) ?? element;
      },
      onChange: (page: number) => {
        onChange?.(page, pageSize);
        if (current !== page) setPageInfo({ current: page });
      },
    };
  }

  const { type: _type, ...offsetPagination } = defaultPagination;

  return {
    showTotal: (all, range) =>
      `${intl.getMessage('pagination.total.range', '第')} ${range[0]}-${
        range[1]
      } ${intl.getMessage(
        'pagination.total.total',
        '条/总共',
      )} ${all} ${intl.getMessage('pagination.total.item', '条')}`,
    total,
    ...(offsetPagination as TablePaginationConfig),
    current:
      pagination !== true && pagination
        ? (pagination.current ?? current)
        : current,
    pageSize:
      pagination !== true && pagination
        ? (pagination.pageSize ?? pageSize)
        : pageSize,
    onChange: (page: number, newPageSize?: number) => {
      const { onChange } = pagination as TablePaginationConfig;
      onChange?.(page, newPageSize || 20);
      // pageSize 改变之后就没必要切换页码
      if (newPageSize !== pageSize || current !== page) {
        setPageInfo({ pageSize: newPageSize, current: page });
      }
    },
  };
}

/**
 * 获取用户的 action 信息
 *
 * @param actionRef
 * @param counter
 * @param onCleanSelected
 */
export function useActionType<T extends object>(
  ref: React.MutableRefObject<ActionType | undefined>,
  action: UseFetchDataAction<T>,
  props: {
    nativeElement?: HTMLDivElement;
    focus?: () => void;
    fullScreen: () => void;
    onCleanSelected: () => void;
    resetAll: () => void;
    editableUtils: ReturnType<typeof import('../../utils').useEditableArray<T>>;
    getSortFilter: NonNullable<ActionType['getSortFilter']>;
    /** 透传给 ActionType 的滚动能力 */
    scrollTo?: ActionType['scrollTo'];
  },
) {
  /** 这里生成action的映射，保证 action 总是使用的最新 只需要渲染一次即可 */
  const userAction = ref.current ?? ({} as ActionType);
  Object.assign(userAction, {
    ...props.editableUtils,
    pageInfo: action.pageInfo,
    nativeElement: props.nativeElement,
    focus: props.focus,
    reload: async (resetPageIndex?: boolean) => {
      // 如果为 true，回到第一页
      if (resetPageIndex) {
        await action.setPageInfo({
          current: 1,
        });
      }
      await action?.reload();
    },
    reloadAndRest: async () => {
      // reload 之后大概率会切换数据，清空一下选择。
      props.onCleanSelected();
      await action.setPageInfo({
        current: 1,
      });
      await action?.reload();
    },
    reset: async () => {
      await props.resetAll();
      await action?.reset?.();
      await action?.reload();
    },
    fullScreen: () => props.fullScreen(),
    clearSelected: () => props.onCleanSelected(),
    setPageInfo: (rest: Parameters<typeof action.setPageInfo>[0]) =>
      action.setPageInfo(rest),
    getSortFilter: props.getSortFilter,
    // 透出 scrollTo（如上层提供）
    scrollTo: props.scrollTo,
  });
  ref.current = userAction;
}

type PostDataType<T> = (data: T) => T;

/**
 * 一个转化的 pipeline 列表
 *
 * @param data
 * @param pipeline
 */
export function postDataPipeline<T>(data: T, pipeline: PostDataType<T>[]) {
  if (pipeline.filter((item) => item).length < 1) {
    return data;
  }
  return pipeline.reduce((pre, postData) => {
    return postData(pre);
  }, data);
}

// isBordered 随产物对外发布（可经包路径深层导入 table/utils），
// 「未传 cardBordered」时的返回值需保持为 false；
// ProTable 内部改用下面的 getCardBordered / resolveTableCardVariant
export const isBordered = (borderType: BorderedType, border?: Bordered) => {
  if (border === undefined) {
    return false;
  }
  if (typeof border === 'boolean') {
    return border;
  }
  return border[borderType];
};

type TableCardVariant = NonNullable<ProCardProps['variant']>;

/** ProTable 内部卡片未做任何配置时的历史默认值：无边框 */
const DEFAULT_TABLE_CARD_VARIANT: TableCardVariant = 'borderless';

/**
 * 读取 cardBordered 对某个区域（search / table）的配置
 *
 * 与 isBordered 的区别：未传 cardBordered 时返回 undefined 而不是 false，
 * 调用方因此能区分「没有配置」和「配置为 false」，前者要继续向下回退
 *
 * @param borderType 卡片区域
 * @param border ProTable 的 cardBordered
 */
export const getCardBordered = (
  borderType: BorderedType,
  border?: Bordered,
): boolean | undefined => {
  if (typeof border === 'boolean') {
    return border;
  }
  return border?.[borderType];
};

/**
 * 解析 ProTable 内部 ProCard 的 variant，优先级从高到低：
 * 1. cardBordered：布尔值，或对象中对应区域有定义的值
 * 2. cardVariant：cardProps.variant
 * 3. configCardVariant：ConfigProvider 的 card.variant
 * 4. 历史默认 borderless
 *
 * 结果总是显式传给 ProCard：未配置时不能传 undefined 交给 ProCard 自己解析，
 * ProCard 的兜底是 outlined，会让存量页面从无边框变成有边框
 *
 * @param borderType 卡片区域
 * @param cardBordered ProTable 的 cardBordered
 * @param cardVariant cardProps.variant
 * @param configCardVariant ConfigProvider.ConfigContext 中的 card?.variant
 */
export function resolveTableCardVariant(
  borderType: BorderedType,
  cardBordered: Bordered | undefined,
  cardVariant: TableCardVariant | undefined,
  configCardVariant: TableCardVariant | undefined,
): TableCardVariant {
  const bordered = getCardBordered(borderType, cardBordered);
  if (bordered !== undefined) {
    return bordered ? 'outlined' : 'borderless';
  }
  return cardVariant ?? configCardVariant ?? DEFAULT_TABLE_CARD_VARIANT;
}

export const isMergeCell = (
  dom: unknown, // 如果是合并单元格的，直接返回对象
) =>
  dom &&
  typeof dom === 'object' &&
  (dom as { props?: { colSpan?: number } })?.props?.colSpan;

/**
 * 根据 key 和 dataIndex 生成唯一 id
 *
 * @param key 用户设置的 key
 * @param dataIndex 在对象中的数据
 * @param index 序列号，理论上唯一
 */
export const genColumnKey = (
  key?: string | number | Key,
  index?: number | string,
): string => {
  if (key) {
    return Array.isArray(key) ? key.join('-') : key.toString();
  }
  return `${index}`;
};

/**
 * 将 ProTable - column - dataIndex 转为字符串形式
 *
 * @param dataIndex Column 中的 dataIndex
 */
export const parseDataIndex = (
  dataIndex: ProColumnType['dataIndex'],
): string | undefined => {
  if (Array.isArray(dataIndex)) {
    return dataIndex.join(',');
  }
  return dataIndex?.toString();
};

/**
 * 平铺所有columns, 用于判断是用的是本地筛选/排序
 * @param data 列配置
 * @returns 平铺后的列配置
 */
type LeafColumn<T> = T extends { children: readonly (infer Child)[] }
  ? LeafColumn<Child>
  : T;
export function flattenColumns<T>(data: readonly T[]): LeafColumn<T>[];
export function flattenColumns(data: readonly unknown[]): unknown[] {
  const _columns: unknown[] = [];

  for (let i = 0; i < data.length; i++) {
    const _curItem = data[i] as { children?: readonly unknown[] };
    if (_curItem.children) {
      _columns.push(...flattenColumns(_curItem.children));
    } else {
      _columns.push(_curItem);
    }
  }

  return _columns;
}

/**
 * 判断是否为本地筛选
 * @param filters 筛选配置
 * @param onFilter 筛选函数
 * @returns 是否为本地筛选
 */
export const isLocalFilter = <T>(
  filters: ProColumnType<T>['filters'],
  onFilter: ProColumnType<T>['onFilter'],
) => {
  return !!filters && !!onFilter;
};

/**
 * 判断是否为本地排序
 * @param sorter 排序配置
 * @returns 是否为本地排序
 */
export const isLocalSorter = <T>(sorter: ProSorter<T>) => {
  return (
    typeof sorter === 'function' ||
    (typeof sorter === 'object' && typeof sorter.compare === 'function')
  );
};

type FilterColumn<T> = Pick<
  ProColumnType<T>,
  'key' | 'filters' | 'onFilter' | 'dataIndex' | 'filteredValue'
>;

// antd reports filters by column.key, while ProTable request/defaults use
// dataIndex (including comma-joined paths). Keep local keys in the index
// so a matching dataIndex alias cannot turn a local filter into a request.
export function indexFilterColumns<T>(columns: readonly FilterColumn<T>[]) {
  const index = new Map<
    string,
    { field: string; previous: AntFilterValue | null } | undefined
  >();
  for (const column of columns) {
    const field = parseDataIndex(column.dataIndex);
    const key = column.key == null ? field : String(column.key);
    if (key === undefined || index.has(key)) continue;
    index.set(
      key,
      field === undefined || isLocalFilter(column.filters, column.onFilter)
        ? undefined
        : { field, previous: column.filteredValue ?? null },
    );
  }
  return index;
}

export function getServerFilterResult<T>(
  filters: Record<string, AntFilterValue | null>,
  columns: FilterColumn<T>[] | ReturnType<typeof indexFilterColumns>,
) {
  const index = Array.isArray(columns) ? indexFilterColumns(columns) : columns;
  const chosen = new Map<string, string>();
  for (const [key, value] of Object.entries(filters)) {
    const column = index.get(key);
    if (!column) continue;
    const { field } = column;
    const other = chosen.get(field);
    if (other !== undefined) {
      // Aliases share a request field. Only the changed column reflects
      // a reset, while its siblings still report the old controlled value.
      // antd restores filter menu keys to each column's option types.
      // Compare their string forms, but pass the original values to request.
      const changed = !isEqual(
        value?.map(String),
        column.previous?.map(String),
      );
      const otherValue = filters[other];
      const otherChanged = !isEqual(
        otherValue?.map(String),
        index.get(other)?.previous?.map(String),
      );
      if (changed !== otherChanged) {
        if (!changed) continue;
      } else if (!!value?.length !== !!otherValue?.length) {
        if (!value?.length) continue;
      } else if (key !== field) continue;
    }
    chosen.set(field, key);
  }
  return Object.fromEntries(
    Array.from(chosen, ([field, key]) => [field, filters[key] as FilterValue]),
  );
}

/**
 * 获取服务端排序数据
 * @param sorterResult 排序数据
 * @returns 服务端排序数据
 */
export const getServerSorterResult = <T>(
  sorterResult: SorterResult<T> | SorterResult<T>[],
) => {
  const result = Array.isArray(sorterResult) ? sorterResult : [sorterResult];

  const serverSorter = result.reduce<Record<string, SortOrder | undefined>>(
    (acc, item) => {
      const sorter = item.column?.sorter;
      if (sorter != null && isLocalSorter<T>(sorter)) return acc;

      const sortKey =
        typeof sorter === 'string'
          ? sorter
          : parseDataIndex(item.column?.dataIndex);
      if (sortKey != null) acc[sortKey] = item.order;

      return acc;
    },
    {},
  );
  return serverSorter;
};

/**
 * 从 ProColumns 数组中取出默认的服务端排序和筛选数据
 * @param columns ProColumns
 */
export const parseServerDefaultColumnConfig = <T, Value>(
  columns: ProColumns<T, Value>[],
) => {
  const filter: Record<string, FilterValue> = {};
  const sort: Record<string, SortOrder> = {};
  columns.forEach((column) => {
    // 转换 dataIndex
    const dataIndex = parseDataIndex(column.dataIndex);
    if (!dataIndex) return; // 没有 dataIndex 的列不参与服务端排序/筛选

    // 当 column 启用服务端 filters 功能时，取出默认的筛选值
    if (column.filters && !isLocalFilter(column.filters, column.onFilter)) {
      const defaultFilteredValue = column.defaultFilteredValue as
        FilterValue | undefined;
      // 没有 defaultFilteredValue 时不写入 null，
      // 避免 request 收到 { dataIndex: null }（#9161）
      if (defaultFilteredValue != null)
        filter[dataIndex] = defaultFilteredValue;
    }

    // 当 column 启用服务端 sorter 功能时，取出默认的排序值
    if (column.sorter && !isLocalSorter(column.sorter)) {
      const sortKey =
        typeof column.sorter === 'string' ? column.sorter : dataIndex;
      // 没有 defaultSortOrder 时不写入 null，
      // 避免 request 收到 { dataIndex: null }（#9161）
      if (column.defaultSortOrder != null)
        sort[sortKey] = column.defaultSortOrder;
    }
  });
  return { sort, filter };
};

/**
 * 解析对应排序值，用作双向绑定
 * @param proSort 排序配置
 * @param columnProps 列配置
 * @returns 排序值
 */
export const parseProSortOrder = <T>(
  proSort: Record<string, SortOrder>,
  columnProps: ProColumnType<T>,
): SortOrder | undefined => {
  const { sorter, sortOrder: columnSortOrder, dataIndex } = columnProps;

  // 优先使用用户明确设置的 sortOrder
  if (columnSortOrder !== undefined) return columnSortOrder;

  // 如果没有排序器配置，直接返回 undefined
  if (sorter == null) return undefined;

  // 如果是本地排序，不使用 proSort 中的值
  if (isLocalSorter(sorter)) return undefined;

  // 服务端排序：确定排序键
  const sortKey =
    typeof sorter === 'string' ? sorter : parseDataIndex(dataIndex);

  // 返回对应的排序值
  return sortKey ? proSort[sortKey] : undefined;
};

/**
 * 解析对应筛选值，用作双向绑定
 * @param proFilter 筛选配置
 * @param columnProps 列配置
 * @returns 筛选值
 */
export const parseProFilteredValue = <T>(
  proFilter: Record<string, FilterValue>,
  columnProps: ProColumnType<T>,
): FilterValue | undefined => {
  const {
    filters,
    onFilter,
    filteredValue: columnFilteredValue,
    dataIndex,
  } = columnProps;

  // 优先使用用户设置的 filteredValue
  if (columnFilteredValue !== undefined)
    return columnFilteredValue as FilterValue;

  // 如果没有筛选配置，直接返回 undefined
  if (filters == null) return undefined;

  // 如果是本地筛选，不使用 proFilter 中的值
  if (isLocalFilter(filters, onFilter)) return undefined;

  // 服务端排序：获取筛选键
  const filterKey = parseDataIndex(dataIndex);

  // 返回对应的筛选值
  return filterKey ? proFilter[filterKey] : undefined;
};

/**
 * 解析 tableViewRender 的 defaultDom：兼容 Element 或惰性工厂（避免在未使用时构造 Table）。
 */
export function resolveTableViewDefaultDom(
  defaultDom: ReactElement | (() => ReactElement),
): ReactElement {
  return typeof defaultDom === 'function' ? defaultDom() : defaultDom;
}

/**
 * 生成可编辑表格的 getRowKey 函数，供 CellEditorTable / RowEditorTable 复用。
 *
 * 规则与 Table.tsx useRowKey / EditableTable getRowKey 保持一致：
 *  - index === -1 时（内部标识新行）直接取字段值，不走 index fallback
 *  - name 模式下使用 index.toString() 作为 key（与 ProTable 内部 rowKey 保持一致）
 *  - 否则取 rowKey 字段值，fallback 到 index.toString()
 *
 * rowKey 类型兼容 antd TableProps.rowKey 的完整联合类型：
 *   string | number | symbol | GetRowKey<DataType>
 * number / symbol 类型在运行时作为属性名使用（通过 String() 转换）。
 */
export function buildEditableTableRowKey<DataType extends object>(
  rowKey:
    | string
    | number
    | symbol
    | import('antd/lib/table/interface').GetRowKey<DataType>,
  name: unknown,
): import('antd/lib/table/interface').GetRowKey<DataType> {
  if (typeof rowKey === 'function') {
    return rowKey as import('antd/lib/table/interface').GetRowKey<DataType>;
  }
  const rowKeyStr = String(rowKey);
  return (record: DataType, index?: number): React.Key => {
    if (index === -1) {
      return (record as Record<string, React.Key>)?.[rowKeyStr];
    }
    if (name) {
      return index?.toString() ?? '';
    }
    return (
      (record as Record<string, React.Key>)?.[rowKeyStr] ??
      index?.toString() ??
      ''
    );
  };
}

/**
 * 将 editableKeys 解析为 RowEditableConfig.onChange 的第二参数，
 * 与 useEditableArray 内 setEditableRowKeys 一致：single 为单条（可为空场景下的 undefined），multiple 为数组。
 */
export function resolveEditingPayloadForRowEditableOnChange<
  DataType extends object,
>(
  keys: Key[],
  dataSource: readonly DataType[] | undefined,
  getRowKey: import('antd/lib/table/interface').GetRowKey<DataType>,
  editableType: 'single' | 'multiple' | undefined,
  childrenColumnName = 'children',
): DataType | DataType[] {
  const cleanKeys = keys.filter((key) => key !== undefined);
  const kvMap = new Map<Key, DataType>();
  const dig = (records: readonly DataType[]) => {
    records.forEach((record, index) => {
      const rowKey = getRowKey(record, index);
      kvMap.set(rowKey, record);
      if (
        record &&
        typeof record === 'object' &&
        childrenColumnName in record
      ) {
        dig(
          ((record as Record<string, unknown>)[childrenColumnName] ||
            []) as DataType[],
        );
      }
    });
  };
  dig(dataSource ?? []);
  const editingRecords = cleanKeys
    .map((key) => kvMap.get(key))
    .filter((k): k is DataType => k !== undefined);
  const type = editableType || 'single';
  const editingPayload = type === 'single' ? editingRecords[0] : editingRecords;
  return editingPayload as DataType | DataType[];
}
