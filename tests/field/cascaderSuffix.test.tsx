import { cleanup, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  props: {} as Record<string, unknown>,
}));

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  const ReactModule = await import('react');
  return {
    ...actual,
    Cascader: ReactModule.forwardRef<unknown, Record<string, unknown>>(
      (props, _ref) => {
        state.props = props;
        return ReactModule.createElement('div', { 'data-testid': 'cascader' });
      },
    ),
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
  mode: 'edit' as const,
  text: '',
  options: [],
  loading,
  layoutClassName: 'pro-field-cascader',
  open: true,
  setOpen: vi.fn(),
  cascaderRef:
    React.createRef<import('antd').GetRef<typeof import('antd').Cascader>>(),
  intl: {
    getMessage: (_key: string, fallback: string) => fallback,
  } as import('../../src/provider').IntlType,
  fieldProps: {},
});

afterEach(() => {
  cleanup();
  state.props = {};
});

describe('FieldCascader antd 6 suffix API', () => {
  editComponents.forEach(([name, Component]) => {
    it(`${name} uses suffix and never passes deprecated suffixIcon`, () => {
      const { rerender } = render(<Component {...createProps(false)} />);

      expect(state.props).not.toHaveProperty('suffixIcon');
      expect(state.props.suffix).toBeUndefined();

      rerender(<Component {...createProps(true)} />);

      expect(state.props).not.toHaveProperty('suffixIcon');
      expect(state.props.suffix).toBeTruthy();
    });
  });
});
