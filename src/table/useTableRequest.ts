import type { SortOrder } from 'antd/lib/table/interface';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ParamsType } from '../provider';
import { stringify, useRefFunction } from '../utils';
import type { FilterValue, PageInfo, ProTableProps } from './typing';
import useFetchData from './useFetchData';

export function useTableRequest<T, U extends ParamsType, V>(
  props: ProTableProps<T, U, V>,
  params: U | ParamsType,
  proFilter: Record<string, FilterValue>,
  proSort: Record<string, SortOrder>,
) {
  const {
    manualRequest,
    search,
    pagination: propsPagination,
    request,
    defaultData,
    onLoad,
    onLoadingChange,
    onRequestError,
    postData,
    revalidateOnFocus = false,
    searchFormRender,
    polling,
  } = props;
  const [formSearch, setFormSearch] = useState<ParamsType | undefined>(() => {
    // 如果手动模式，或者 search 不存在的时候设置为 undefined
    // undefined 就不会触发首次加载
    if (manualRequest || search !== false) {
      return undefined;
    }
    return {};
  });

  /**
   * `actionRef.current?.reset()` 会在同一事件循环里同步调用 `action.reload()`。
   * 由于 React state 更新是异步的，如果仅 setState，reload 可能仍读取到旧的 formSearch。
   * 使用 ref 作为请求参数的同步来源，保证 reset/toolbar 等场景下参数与表单展示一致。
   */
  const formSearchRef = useRef<ParamsType | undefined>(formSearch);
  const setFormSearchWithRef = useRefFunction(
    (next: React.SetStateAction<ParamsType | undefined>) => {
      const nextValue =
        typeof next === 'function' ? next(formSearchRef.current) : next;
      formSearchRef.current = nextValue;
      setFormSearch(nextValue);
    },
  );

  /** 需要初始化 不然默认可能报错 这里取了 defaultCurrent 和 current 为了保证不会重复刷新 */
  const fetchPagination =
    typeof propsPagination === 'object'
      ? propsPagination
      : { defaultCurrent: 1, defaultPageSize: 20, pageSize: 20, current: 1 };

  // ============================ useFetchData ============================
  const fetchData = useMemo(() => {
    if (!request) return undefined;
    return async (pageParams?: Partial<PageInfo>) => {
      const actionParams: ParamsType = {
        ...(pageParams || {}),
        ...(formSearchRef.current || {}),
        ...params,
      };

      delete actionParams._timestamp;
      return request(actionParams as U, proSort, proFilter);
    };
  }, [params, proFilter, proSort, request]);

  const action = useFetchData<T>(fetchData, defaultData, {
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

  return { action, formSearch, setFormSearchWithRef };
}
