import { cleanup, render } from '@testing-library/react';
import type * as Antd from 'antd';
import type { Cascader, GetRef } from 'antd';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  props: {} as Record<string, unknown>,
}));

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof Antd>();
  const ReactModule = await import('react');
  return {
    ...actual,
    Cascader: ReactModule.forwardRef<unknown, Record<string, unknown>>(
      (props, _ref) => {
        state.props = props;
        return <actual.Cascader {...props} />;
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
  cascaderRef: React.createRef<GetRef<typeof Cascader>>(),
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
    it(`${name} shows the loading icon without passing deprecated suffixIcon`, () => {
      const { container, rerender } = render(
        <Component {...createProps(false)} />,
      );

      expect(state.props).not.toHaveProperty('suffixIcon');
      expect(container.querySelector('.anticon-loading')).toBeNull();

      rerender(<Component {...createProps(true)} />);

      expect(state.props).not.toHaveProperty('suffixIcon');
      expect(container.querySelector('.anticon-loading')).toBeTruthy();

      rerender(<Component {...createProps(false)} />);
      expect(container.querySelector('.anticon-loading')).toBeNull();
    });
  });
});
