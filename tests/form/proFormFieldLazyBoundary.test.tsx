import { createProFormFieldLazyBoundary } from '../../src/form/components/FormItem/proFormFieldLazyBoundary';
import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

describe('createProFormFieldLazyBoundary', () => {
  it('returns fallback when disabled', () => {
    const Boundary = createProFormFieldLazyBoundary(() =>
      Promise.resolve({
        default: () => <div data-testid="lazy-branch">loaded</div>,
      }),
    );

    render(
      <Boundary enabled={false} fallback={<div data-testid="fallback">fb</div>} />,
    );

    expect(screen.getByTestId('fallback')).toBeTruthy();
    expect(screen.queryByTestId('lazy-branch')).toBeNull();
  });

  it('loads async branch when enabled', async () => {
    const Boundary = createProFormFieldLazyBoundary<{ marker: string }>(() =>
      Promise.resolve({
        default: ({ marker }) => <div data-testid="lazy-branch">{marker}</div>,
      }),
    );

    render(
      <Boundary
        enabled
        marker="ok"
        fallback={<div data-testid="fallback">fb</div>}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('lazy-branch').textContent).toBe('ok');
    });
  });

  it('keeps the fallback mounted until the async branch has committed', async () => {
    let resolveLoad!: () => void;
    const seenWithBranch: boolean[] = [];
    const Boundary = createProFormFieldLazyBoundary<Record<string, unknown>>(
      () =>
        new Promise((resolve) => {
          resolveLoad = () =>
            resolve({
              default: () => {
                // 分支挂载的那一刻，过渡内容必须还在（其中的字段先于旧实例注册）
                React.useEffect(() => {
                  seenWithBranch.push(
                    screen.queryByTestId('fallback') !== null,
                  );
                }, []);
                return <div data-testid="lazy-branch">loaded</div>;
              },
            });
        }),
    );

    render(
      <Boundary enabled fallback={<div data-testid="fallback">fb</div>} />,
    );

    expect(screen.getByTestId('fallback')).toBeTruthy();
    expect(screen.queryByTestId('lazy-branch')).toBeNull();

    await act(async () => {
      resolveLoad();
    });

    await waitFor(() => {
      expect(screen.queryByTestId('fallback')).toBeNull();
    });
    expect(screen.getByTestId('lazy-branch').textContent).toBe('loaded');
    expect(seenWithBranch).toEqual([true]);
  });
});
