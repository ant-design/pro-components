import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  RequestCacheProvider,
  useRequestData,
} from '../../src/utils/hooks/useRequestData';

it('isolates same-key requests and cache removal between providers', async () => {
  const mount = (value: string) =>
    renderHook(
      () => useRequestData({ key: ['shared'], fetcher: async () => value }),
      { wrapper: RequestCacheProvider },
    );

  const first = mount('first');
  const second = mount('second');

  await waitFor(() => {
    expect(first.result.current.data).toBe('first');
    expect(second.result.current.data).toBe('second');
  });

  act(() => first.result.current.remove());
  expect(first.result.current.data).toBeUndefined();
  second.rerender();
  expect(second.result.current.data).toBe('second');
});
