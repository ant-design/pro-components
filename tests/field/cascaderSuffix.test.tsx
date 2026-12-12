import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  props: {} as Record<string, any>,
}));

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  const ReactModule = await import('react');
  return {
    ...actual,
    Cascader: ReactModule.forwardRef((props: any, _ref: any) => {
      state.props = props;
      return ReactModule.createElement('div', { 'data-testid': 'cascader' });
    }),
  };
});

import { FieldCascaderEdit } from '../../src/field/components/Cascader/FieldCascaderEdit';
import { FieldCascaderLightEdit } from '../../src/field/components/Cascader/FieldCascaderLightEdit';

const editComponents = [
  ['FieldCascaderEdit', FieldCascaderEdit],
  ['FieldCascaderLightEdit', FieldCascaderLightEdit],
] as const;

const createProps = (loading: boolean) => ({
  placeholder: 'Please select',
  mode: 'edit',
  text: undefined,
  options: [],
  loading,
  layoutClassName: 'pro-field-cascader',
  open: true,
  setOpen: vi.fn(),
  cascaderRef: React.createRef<any>(),
  intl: {
    getMessage: (_key: string, fallback: string) => fallback,
  } as any,
  fieldProps: {},
});

afterEach(() => {
  cleanup();
  state.props = {};
});

describe('FieldCascader antd 6 suffix API', () => {
  editComponents.forEach(([name, Component]) => {
    it(`${name} uses suffix and never passes deprecated suffixIcon`, () => {
      const { rerender } = render(
        <Component {...(createProps(false) as any)} />,
      );

      expect(state.props).not.toHaveProperty('suffixIcon');
      expect(state.props.suffix).toBeUndefined();

      rerender(<Component {...(createProps(true) as any)} />);

      expect(state.props).not.toHaveProperty('suffixIcon');
      expect(state.props.suffix).toBeTruthy();
    });
  });
});
