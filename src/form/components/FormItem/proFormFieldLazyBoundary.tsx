import React from 'react';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

export type ProFormFieldLazyBoundaryExtra = {
  enabled?: boolean;
  fallback: React.ReactNode;
};

/**
 * Shared lazy boundary for optional ProForm field branches (LightFilter popover, …).
 * Each loader stays in its own chunk; do not merge optional paths into one dynamic import.
 */
export function createProFormFieldLazyBoundary<BranchProps extends object>(
  loader: () => Promise<{ default: React.ComponentType<BranchProps> }>,
) {
  const LazyComponent = React.lazy(loader) as React.LazyExoticComponent<
    React.ComponentType<Record<string, unknown>>
  >;

  function LazyBranch({
    onCommitted,
    ...rest
  }: BranchProps & { onCommitted: (committed: boolean) => void }) {
    // Runs in the commit that mounts the lazy branch, before the fallback is dropped
    useIsomorphicLayoutEffect(() => onCommitted(true), [onCommitted]);
    return <LazyComponent {...rest} />;
  }

  function Boundary(props: BranchProps & ProFormFieldLazyBoundaryExtra) {
    const { enabled = true, fallback, ...rest } = props;
    const [committed, setCommitted] = React.useState(false);
    if (!enabled) {
      return <>{fallback}</>;
    }
    return (
      <>
        {/*
          The fallback is rendered outside <Suspense> and kept until the lazy
          branch has committed. Swapping it inside <Suspense> unregisters its
          field before the replacement registers, and rc-form resets a
          preserve={false} field to its initial value on that gap.
        */}
        {committed ? null : fallback}
        <React.Suspense fallback={null}>
          <LazyBranch {...(rest as BranchProps)} onCommitted={setCommitted} />
        </React.Suspense>
      </>
    );
  }

  Boundary.displayName = 'ProFormFieldLazyBoundary';
  return Boundary;
}
