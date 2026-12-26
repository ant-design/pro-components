import { describe, expect, it, vi } from 'vitest';

type Result = { data: { name: string } };

const deferred = () => {
  let resolve!: (value: Result) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<Result>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const actEnvironment = globalThis as typeof globalThis & {
  IS_REACT_ACT_ENVIRONMENT?: boolean;
};

/**
 * setupTests 把 useLayoutEffect 映射成了 useEffect。这里要观察
 * 「commit 之后、启动新请求的 passive effect 之前」的窗口，需要真实的提交阶段回调。
 */
vi.doUnmock('react');
vi.resetModules();
const React = await import('react');
const RTL = await import('@testing-library/react');
const { ProDescriptions } = await import('@ant-design/pro-components');

/**
 * 让旧请求在新 props 提交之后、新参数的 passive effect 执行之前 settle。
 */
const settleStaleAfterCommit = async (
  nextProps: 'newParams' | 'noRequest',
  settle: 'resolve' | 'reject',
) => {
  const stale = deferred();
  const current = deferred();
  const request = vi.fn((params?: { id?: number }) =>
    params?.id === 1 ? stale.promise : current.promise,
  );
  const onDataSourceChange = vi.fn();
  const onRequestError = vi.fn();
  const onLoadingChange = vi.fn();
  let commit = () => {};
  let settleNow: (() => void) | undefined;
  const Harness = () => {
    const [changed, setChanged] = React.useState(false);
    commit = () => setChanged(true);
    React.useLayoutEffect(() => {
      if (!changed) {
        return;
      }
      // 用掉当前任务的时间片：Scheduler 会在 commit 之后让出主线程，
      // passive effect 被推到下一个任务，旧请求的回调（微任务）得以先执行
      const start = performance.now();
      while (performance.now() - start < 8) {
        // 空转即可
      }
      settleNow?.();
    }, [changed]);
    return (
      <ProDescriptions
        params={{ id: changed ? 2 : 1 }}
        request={nextProps === 'noRequest' && changed ? undefined : request}
        dataSource={
          nextProps === 'noRequest' && changed ? { name: 'Local' } : undefined
        }
        columns={[{ title: 'Name', dataIndex: 'name' }]}
        onDataSourceChange={onDataSourceChange}
        onRequestError={onRequestError}
        onLoadingChange={onLoadingChange}
      />
    );
  };
  const view = RTL.render(<Harness />);
  await RTL.waitFor(() => expect(request).toHaveBeenCalledTimes(1));

  settleNow = () => {
    if (settle === 'resolve') {
      stale.resolve({ data: { name: 'Stale' } });
    } else {
      stale.reject(new Error('stale failure'));
    }
  };
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = false;
  try {
    // act 之外的更新走默认优先级，commit 与 passive effect 才会分属两个任务
    commit();
    if (nextProps === 'newParams') {
      await RTL.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    } else {
      await RTL.waitFor(() =>
        expect(view.getByText('Local')).toBeInTheDocument(),
      );
    }
  } finally {
    actEnvironment.IS_REACT_ACT_ENVIRONMENT = true;
  }

  const finishCurrent = async () => {
    await RTL.act(async () => current.resolve({ data: { name: 'Current' } }));
  };
  return {
    view,
    finishCurrent,
    onDataSourceChange,
    onRequestError,
    onLoadingChange,
  };
};

describe('ProDescriptions stale request settles after commit', () => {
  it('ignores the stale data and keeps loading when params changed', async () => {
    const { view, finishCurrent, onDataSourceChange, onLoadingChange } =
      await settleStaleAfterCommit('newParams', 'resolve');
    expect(onDataSourceChange).not.toHaveBeenCalled();
    expect(onLoadingChange).not.toHaveBeenCalledWith(false);
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeTruthy();

    await finishCurrent();
    expect(view.getByText('Current')).toBeInTheDocument();
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeNull();
    view.unmount();
  });

  it('does not report a stale failure when params changed', async () => {
    const { view, finishCurrent, onRequestError } =
      await settleStaleAfterCommit('newParams', 'reject');
    expect(onRequestError).not.toHaveBeenCalled();
    expect(view.baseElement.querySelector('.ant-skeleton')).toBeTruthy();

    await finishCurrent();
    expect(view.getByText('Current')).toBeInTheDocument();
    view.unmount();
  });

  it('ignores the stale data when request was removed', async () => {
    const { view, onDataSourceChange } = await settleStaleAfterCommit(
      'noRequest',
      'resolve',
    );
    expect(onDataSourceChange).not.toHaveBeenCalled();
    expect(view.getByText('Local')).toBeInTheDocument();
    view.unmount();
  });
});
