import { noteOnce } from '@rc-component/util';
import { useMemo, useState } from 'react';
import type { ProTableProps, UseFetchDataAction } from './typing';
import { flattenColumns, isLocalFilter, isLocalSorter } from './utils';
import {
  type genProColumnToColumn,
  type TableColumnContext,
} from './utils/genProColumnToColumn';
import {
  calcRowSpanMap,
  resolveMergeFieldDescriptors,
  wrapColumnsWithRowSpan,
} from './utils/mergeCellSpan';

/** 空合并字段描述符：共享引用，避免树形数据跳过时 memo 引用抖动 */
const EMPTY_MERGE_FIELD_DESCRIPTORS: never[] = [];

export function useRowSpan<T extends object, U, V>(
  props: ProTableProps<T, U, V>,
  propsColumns: NonNullable<ProTableProps<T, U, V>['columns']>,
  action: UseFetchDataAction<T>,
  mergedDataSource: readonly T[],
  pagination: ProTableProps<T, U, V>['pagination'],
  tableColumn: ReturnType<typeof genProColumnToColumn<T>>,
  editableUtils: TableColumnContext<T>['editableUtils'],
) {
  const { mergeFields, request } = props;
  const editableConfig = !!props.editable;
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
      (action.dataSource || []).some((row) => {
        const children = (row as Record<string, unknown>)?.[
          props.expandable?.childrenColumnName ??
            props.childrenColumnName ??
            'children'
        ];
        return Array.isArray(children) && children.length > 0;
      }),
    [
      mergeFieldDescriptors,
      action.dataSource,
      props.expandable?.childrenColumnName,
      props.childrenColumnName,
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
      effectiveMergeDescriptors.length > 0 &&
      flattenColumns(propsColumns).some((column) => {
        if (!column) return false;
        if (
          column.sorter &&
          isLocalSorter(column.sorter) &&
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
    [propsColumns, effectiveMergeDescriptors],
  );

  /** 合并保护条件:onChange 感知到的 + 列配置即生效的本地排序/筛选 */
  const hasLocalOrderActive = hasActiveLocalOrder || hasLocalOrderFromColumns;

  /** 参与合并计算的当前页数据：只合并当前页内连续同值 */
  const isPaginationEnabled = pagination !== false;
  const paginationCurrent = isPaginationEnabled
    ? pagination?.current
    : undefined;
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
      editableUtils.editableKeys,
    ],
  );

  /** 注入 rowSpan 后的列：未开启合并时直接透传 tableColumn，零开销 */
  const tableColumnWithRowSpan = useMemo(() => {
    if (effectiveMergeDescriptors.length === 0) return tableColumn;
    return wrapColumnsWithRowSpan<T>(tableColumn, rowSpanMap);
  }, [tableColumn, rowSpanMap, effectiveMergeDescriptors]);

  return {
    tableColumnWithRowSpan,
    effectiveMergeDescriptors,
    setCapturedPageData,
    setHasActiveLocalOrder,
  };
}
