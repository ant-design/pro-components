import { useCallback, useRef } from 'react';

export function useRefFunction<Args extends unknown[], Result>(
  reFunction: (...args: Args) => Result,
) {
  const ref = useRef(reFunction);
  ref.current = reFunction;
  return useCallback((...args: Args): Result => ref.current?.(...args), []);
}
