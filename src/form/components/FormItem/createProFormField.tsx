import React from 'react';
import type {
  ExtendsProps,
  ProFormFieldItemProps,
  ProFormItemCreateConfig,
} from '../../typing';
import {
  type ProFormFieldShellFunctionProps,
  useProFormFieldShell,
} from './useProFormFieldShell';

import type { ProFormFieldDependencyBranchProps } from './proFormFieldDependencyBranch';

export const TYPE = Symbol('ProFormComponent');

type DependencyModule = typeof import('./proFormFieldDependencyBranch');
let loadedDependency: DependencyModule | undefined;

// Only dependent fields subscribe to the load. Keep a successful module for
// synchronous remounts and let a later mount retry a failed chunk in isolation.
function DependencyBranch(props: ProFormFieldDependencyBranchProps) {
  const [branch, setBranch] = React.useState(loadedDependency);
  React.useEffect(() => {
    if (branch) return;
    let active = true;
    import('./proFormFieldDependencyBranch').then(
      (module) => {
        loadedDependency = module;
        if (active) setBranch(module);
      },
      (error) => {
        if (active)
          console.error('Failed to load ProForm field dependencies', error);
      },
    );
    return () => {
      active = false;
    };
  }, [branch]);

  if (!branch) return null;
  return <branch.ProFormFieldDependencyBranch {...props} />;
}

type ProFormComponent<P, Extends> = React.ForwardRefExoticComponent<
  React.PropsWithoutRef<P & Extends> & React.RefAttributes<unknown>
>;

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
        dependenciesValues?: Record<string, unknown>;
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

    // SchemaForm already subscribes to dependencies and supplies their values.
    // Standalone fields only load the subscription when they actually need it.
    if (!dependencies || props.dependenciesValues !== undefined) return field;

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
