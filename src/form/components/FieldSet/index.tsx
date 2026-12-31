import { toArray } from '@rc-component/util';
import type { SpaceProps } from 'antd';
import { Space } from 'antd';
import React, { useCallback, useImperativeHandle } from 'react';
import { runFunction, useRefFunction } from '../../../utils';
import type { GroupProps } from '../../../utils/antdTypes';
import { useGridHelpers } from '../../helpers';
import type { ProFormItemProps } from '../FormItem';
import { createProFormField } from '../FormItem/createProFormField';

export type ProFormFieldSetProps<T = unknown> = {
  value?: T[];
  onChange?: (value: T[]) => void;
  colProps?: import('antd').ColProps;
  rowProps?: import('antd').RowProps;
  space?: SpaceProps | GroupProps;
  valuePropName?: string;
  type?: 'space' | 'group';
  fieldProps?: { onChange?: (value: unknown) => void };
  convertValue?: ProFormItemProps['convertValue'];
  transform?: ProFormItemProps['transform'];
  children?:
    | ((value: T[], props: ProFormFieldSetProps) => React.ReactNode)
    | React.ReactNode;
};

const FieldSetType = {
  space: Space,
  group: Space.Compact,
};

export function defaultGetValueFromEvent(
  valuePropName: string,
  ...args: unknown[]
) {
  const event = args[0] as { target?: Record<string, unknown> } | undefined;
  if (event && event.target && valuePropName in event.target) {
    return (event.target as HTMLInputElement & Record<string, unknown>)[
      valuePropName
    ];
  }
  return event;
}

const FieldSet: React.FC<ProFormFieldSetProps> = (props) => {
  const {
    children,
    value = [],
    valuePropName,
    onChange,
    fieldProps,
    space,
    type = 'space',
    transform: _transform,
    convertValue: _convertValue,
    ...rest
  } = props;
  const safeValue = Array.isArray(value) ? value : [];
  /**
   * 使用方法的引用防止闭包
   *
   * @param fileValue
   * @param index
   */
  const fieldSetOnChange = useRefFunction(
    (fileValue: unknown, index: number) => {
      const newValues = [...safeValue];
      newValues[index] = defaultGetValueFromEvent(
        valuePropName || 'value',
        fileValue,
      );

      onChange?.(newValues);
      fieldProps?.onChange?.(newValues);
    },
  );

  let itemIndex = -1;
  const list = toArray(runFunction(children, safeValue, props)).map((item) => {
    if (
      React.isValidElement<{
        fieldProps?: { onChange?: (...args: unknown[]) => void } & Record<
          string,
          unknown
        >;
        proFieldProps?: Record<string, unknown>;
        onChange?: (...args: unknown[]) => void;
        value?: unknown;
        readonly?: boolean;
      }>(item)
    ) {
      itemIndex += 1;
      const index = itemIndex;
      const itemProps = item.props as { readonly?: boolean } | undefined;
      const displayName = (item?.type as { displayName?: string } | undefined)
        ?.displayName;
      // LightFilter.input / CompactFilter.input 等字段助手在 FieldSet 内部作为
      // 复合值的一项渲染，须按 ProFormComponent 接管值且关闭嵌套 light 包装。
      const isFilterFieldHelper =
        displayName === 'LightFilterField' ||
        displayName === 'CompactFilterField';
      const isProFromItem =
        displayName === 'ProFormComponent' ||
        isFilterFieldHelper ||
        itemProps?.readonly;
      const forkProps = isProFromItem
        ? {
            key: index,
            ignoreFormItem: true,
            ...(item.props || {}),
            ...(isFilterFieldHelper
              ? {
                  proFieldProps: {
                    ...item.props?.proFieldProps,
                    light: false,
                  },
                }
              : {}),
            // 如果不是我们自定义的组件 fieldProps 无法识别
            fieldProps: {
              ...item?.props?.fieldProps,
              onChange: (...restParams: unknown[]) => {
                fieldSetOnChange(restParams[0], index);
                item?.props?.onChange?.(...restParams);
                item?.props?.fieldProps?.onChange?.(...restParams);
              },
            },
            value: safeValue[index],
            onChange: undefined,
          }
        : {
            key: index,
            ...(item.props || {}),
            value: safeValue[index],
            onChange: (...restParams: unknown[]) => {
              fieldSetOnChange(restParams[0], index);
              item.props.onChange?.(...restParams);
            },
          };
      return React.cloneElement(item, forkProps);
    }
    return item;
  });
  const Components = FieldSetType[type] as React.FC<SpaceProps>;

  const { RowWrapper } = useGridHelpers(rest);

  const Wrapper: React.FC = useCallback(
    ({ children: dom }: { children?: React.ReactNode }) => {
      // 从 space props 中提取 wrap，如果未定义则不传递
      const spacePropsWithWrap = {
        ...(space as SpaceProps),
        align: 'start' as const,
      };

      // 只有当 space 中明确定义了 wrap 时才传递，否则使用组件默认行为
      if (type === 'space' && (space as SpaceProps)?.wrap !== undefined) {
        spacePropsWithWrap.wrap = (space as SpaceProps).wrap;
      }

      return <Components {...spacePropsWithWrap}>{dom}</Components>;
    },
    [Components, space, type],
  );

  return <RowWrapper Wrapper={Wrapper}>{list}</RowWrapper>;
};

const BaseProFormFieldSet: React.FC<
  Omit<ProFormItemProps, 'children'> & ProFormFieldSetProps
> = React.forwardRef(({ children, space, valuePropName, ...rest }, ref) => {
  useImperativeHandle(ref, () => ({}));
  return (
    <FieldSet
      space={space}
      valuePropName={valuePropName}
      {...rest.fieldProps}
      // 把 fieldProps 里的重置掉
      onChange={undefined}
      {...rest}
    >
      {children}
    </FieldSet>
  );
});

const ProFormFieldSet = createProFormField<
  Omit<ProFormItemProps, 'children'>
>?.(BaseProFormFieldSet);

export default ProFormFieldSet as typeof BaseProFormFieldSet;
