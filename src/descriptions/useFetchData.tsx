import { useControlledState } from '@rc-component/util';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';

export type ProDescriptionsRequestResult<T = unknown> = {
  data?: T;
  success?: boolean;
};

/** @deprecated 使用 {@link ProDescriptionsRequestResult} */
export type RequestData<T = unknown> = ProDescriptionsRequestResult<T>;

// SSR 下 useLayoutEffect 不会执行，退回 useEffect
const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export type UseProDescriptionsFetchAction<TData> = {
  dataSource: TData | undefined;
  setDataSource: (value: TData | undefined) => void;
  loading?: boolean;
  reload: () => Promise<void>;
};

const useFetchData = <
  TData,
  TResponse extends ProDescriptionsRequestResult<TData>,
>(
  getData: () => Promise<TResponse>,
  options?: {
    paramsKey?: string;
    manual: boolean;
    loading?: boolean;
    onLoadingChange?: (loading?: boolean) => void;
    onRequestError?: (e: Error) => void;
    dataSource?: TData;
    defaultDataSource?: TData;
    onDataSourceChange?: (value: TData | undefined) => void;
  },
): UseProDescriptionsFetchAction<TData> => {
  const {
    onRequestError,
    paramsKey,
    manual,
    dataSource,
    defaultDataSource,
    onDataSourceChange,
  } = options || {};
  const [entity, setEntityInner] = useControlledState<TData | undefined>(
    defaultDataSource,
    dataSource,
  );
  const setEntity = useCallback(
    (
      updater:
        TData | undefined | ((prev: TData | undefined) => TData | undefined),
    ) => {
      setEntityInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: TData | undefined) => TData | undefined)(prev)
            : updater;
        onDataSourceChange?.(next);
        return next;
      });
    },
    [onDataSourceChange],
  );
  const [loading, setLoadingInner] = useControlledState<boolean | undefined>(
    options?.loading,
    options?.loading,
  );

  // 回调同样只取已提交的那一份：并发渲染可能已经用新 props 渲染过本组件却没有提交
  const committedOnLoadingChange = useRef(options?.onLoadingChange);
  useIsomorphicLayoutEffect(() => {
    committedOnLoadingChange.current = options?.onLoadingChange;
  });

  /**
   * 包装 setLoading，使用 queueMicrotask 延迟回调调用
   * 避免在渲染阶段调用外部回调导致的 React 警告
   */
  const setLoading = useCallback(
    (
      updater:
        | boolean
        | undefined
        | ((prev: boolean | undefined) => boolean | undefined),
    ) => {
      setLoadingInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: boolean | undefined) => boolean | undefined)(prev)
            : updater;
        queueMicrotask(() => {
          committedOnLoadingChange.current?.(next);
        });
        return next;
      });
    },
    [],
  );

  const pendingRequest = useRef<{ paramsKey?: string }>();

  // 请求只依赖已提交的快照：并发渲染可能已经用新 params 渲染过本组件却没有提交
  // （例如 transition 被挂起），此时 actionRef.reload 仍应对应当前界面上的参数
  const committed = useRef({
    paramsKey,
    getData,
    onRequestError,
    setLoading,
    setEntity,
  });
  useIsomorphicLayoutEffect(() => {
    committed.current = {
      paramsKey,
      getData,
      onRequestError,
      setLoading,
      setEntity,
    };
  });

  const fetchList = useCallback(async () => {
    const { paramsKey, getData, onRequestError, setLoading, setEntity } =
      committed.current;
    if (
      pendingRequest.current &&
      pendingRequest.current.paramsKey === paramsKey
    ) {
      return;
    }
    const request = { paramsKey };
    pendingRequest.current = request;
    setLoading(true);

    try {
      const { data, success } = (await getData()) || {};
      if (pendingRequest.current === request && success !== false) {
        setEntity(data);
      }
    } catch (e) {
      if (pendingRequest.current !== request) return;
      const error = e instanceof Error ? e : new Error(String(e));
      if (!onRequestError) throw error;
      onRequestError(error);
    } finally {
      if (pendingRequest.current === request) {
        pendingRequest.current = undefined;
        setLoading(false);
      }
    }
  }, []);

  // params 或 request 有无一旦变化，就在提交阶段让在途请求过期：
  // 启动新请求的 useEffect 可能晚于旧请求的回调执行，
  // 这段时间里旧请求不应再发布数据、上报错误或关闭 loading
  useIsomorphicLayoutEffect(() => {
    if (!pendingRequest.current) {
      return;
    }
    if (manual || pendingRequest.current.paramsKey !== paramsKey) {
      pendingRequest.current = undefined;
      if (manual) {
        setLoading(false);
      }
    }
  }, [paramsKey, manual, setLoading]);

  useEffect(() => {
    if (!manual) {
      fetchList();
    }
  }, [paramsKey, manual, fetchList]);

  return useMemo(
    () => ({
      dataSource: entity,
      setDataSource: setEntity,
      loading,
      reload: fetchList,
    }),
    [entity, setEntity, loading, fetchList],
  );
};

export default useFetchData;
