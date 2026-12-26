import React from 'react';
import { ProConfigContext } from '../../../provider/context';
import type {
  ExtendsProps,
  ProFormFieldItemProps,
  ProFormItemCreateConfig,
} from '../../typing';
import type { ProFormFieldDependencyBranchProps } from './proFormFieldDependencyBranch';
import {
  type ProFormFieldShellFunctionProps,
  useProFormFieldShell,
} from './useProFormFieldShell';

export const TYPE = Symbol('ProFormComponent');

type Branch = React.ComponentType<ProFormFieldDependencyBranchProps>;
type LazyBranchProps = ProFormFieldDependencyBranchProps & {
  retry: () => void;
};

function DependencyFallback({ children, retry }: LazyBranchProps) {
  const { intl } = React.useContext(ProConfigContext);
  // Keep validation registered without issuing queries with missing params.
  return (
    <>
      {React.cloneElement(children, { disabled: true, request: undefined })}
      <div role="alert">
        <button type="button" onClick={retry}>
          {intl?.getMessage('tableToolBar.reload', '刷新') ?? '刷新'}
        </button>
      </div>
    </>
  );
}

let lazyBranch:
  React.LazyExoticComponent<React.ComponentType<LazyBranchProps>> | undefined;
const loadDependency = () => import('./proFormFieldDependencyBranch');

function getDependency() {
  // Share the in-flight load for streaming SSR and mounted fields. Retry once
  // before offering an explicit retry, without caching a failed import.
  lazyBranch ??= React.lazy<React.ComponentType<LazyBranchProps>>(() =>
    loadDependency()
      .catch(loadDependency)
      .then(
        (module) => ({ default: module.ProFormFieldDependencyBranch }),
        (error) => {
          lazyBranch = undefined;
          console.error('Failed to load ProForm field dependencies', error);
          return { default: DependencyFallback };
        },
      ),
  );
  return lazyBranch;
}

function LazyDependency(props: ProFormFieldDependencyBranchProps) {
  const [Dependency, setDependency] = React.useState(getDependency);
  return (
    <React.Suspense fallback={null}>
      <Dependency {...props} retry={() => setDependency(getDependency())} />
    </React.Suspense>
  );
}

type ProFormComponent<P, Extends> = React.ForwardRefExoticComponent<
  React.PropsWithoutRef<P & Extends> & React.RefAttributes<unknown>
>;

export function createFieldShell<P extends ProFormFieldItemProps<object>>(
  Field: React.ComponentType<P> | React.ForwardRefExoticComponent<P>,
  config: ProFormItemCreateConfig | undefined,
  DependencyBranch: Branch | null = LazyDependency,
): ProFormComponent<P, ExtendsProps & ProFormFieldShellFunctionProps> {
  Field.displayName = 'ProFormComponent';

  const FieldWithContext = React.forwardRef<
    unknown,
    P & ExtendsProps & ProFormFieldShellFunctionProps
  >((props, forwardedRef) =>
    useProFormFieldShell(
      props as P & ExtendsProps & ProFormFieldShellFunctionProps,
      forwardedRef,
      { Field, config },
    ),
  );
  FieldWithContext.displayName = 'ProFormComponent';

  const DependencyWrapper = React.forwardRef<
    unknown,
    P &
      ExtendsProps &
      ProFormFieldShellFunctionProps & {
        originDependencies?: string[];
      }
  >((props, forwardedRef) => {
    const { dependencies, originDependencies } = props;
    const field = (
      <FieldWithContext
        ref={forwardedRef}
        dependencies={dependencies}
        {...props}
      />
    );

    if (!dependencies || !DependencyBranch) return field;

    return (
      <DependencyBranch
        dependencies={dependencies}
        originDependencies={originDependencies}
      >
        {field}
      </DependencyBranch>
    );
  });
  DependencyWrapper.displayName = 'ProFormComponent';

  return DependencyWrapper;
}

/**
 * 将内部 Field 包成带 Form.Item、栅格、依赖与 light 协议的 Pro 表单项。
 *
 * @see useProFormFieldShell 壳层合并逻辑
 */
export function createProFormField<
  P extends ProFormFieldItemProps<object> = ProFormFieldItemProps,
>(
  Field: React.ComponentType<P> | React.ForwardRefExoticComponent<P>,
  config?: ProFormItemCreateConfig,
): ProFormComponent<P, ExtendsProps & ProFormFieldShellFunctionProps> {
  return createFieldShell(Field, config);
}
