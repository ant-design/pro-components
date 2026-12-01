import { useControlledState } from '@rc-component/util';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useRefFunction } from '../utils';

export type ProDescriptionsRequestResult<T = unknown> = {
  data?: T;
  success?: boolean;
};

/** @deprecated 使用 {@link ProDescriptionsRequestResult} */
export type RequestData<T = unknown> = ProDescriptionsRequestResult<T>;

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

  /**
   * 使用 useRefFunction 包装回调，确保引用稳定
   */
  const onLoadingChange = useRefFunction((l?: boolean) => {
    options?.onLoadingChange?.(l);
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
          onLoadingChange(next);
        });
        return next;
      });
    },
    [onLoadingChange],
  );

  const pendingRequest = useRef<{ paramsKey?: string }>();

  const fetchList = useRefFunction(async () => {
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
  });

  useEffect(() => {
    if (!manual) {
      fetchList();
    } else if (pendingRequest.current) {
      pendingRequest.current = undefined;
      setLoading(false);
    }
  }, [paramsKey, manual, fetchList, setLoading]);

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
