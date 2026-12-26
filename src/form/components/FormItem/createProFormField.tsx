import React from 'react';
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
let lazyBranch: React.LazyExoticComponent<Branch> | undefined;

function LazyDependency(props: ProFormFieldDependencyBranchProps) {
  // Stream dependent fields on the server. If a chunk fails, keep the field
  // and its validation mounted, and allow a later mount to retry the import.
  const [Dependency] = React.useState(() => {
    lazyBranch ??= React.lazy<Branch>(() =>
      import('./proFormFieldDependencyBranch').then(
        (module) => ({ default: module.ProFormFieldDependencyBranch }),
        (error) => {
          lazyBranch = undefined;
          console.error('Failed to load ProForm field dependencies', error);
          return {
            default: ({ children }: ProFormFieldDependencyBranchProps) =>
              children,
          };
        },
      ),
    );
    return lazyBranch;
  });
  return (
    <React.Suspense fallback={null}>
      <Dependency {...props} />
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
