import { omit } from '@rc-component/util';
import React from 'react';
import { omitUndefined } from '../../../../utils';
import ProFormDependency from '../../Dependency';
import type { ProFormFieldProps } from '../../Field';
import ProFormField, { createFieldWithDependency } from '../../Field';
import type { ProSchemaRenderValueTypeFunction } from '../typing';

const ResolvedField = createFieldWithDependency(null);

export const field: ProSchemaRenderValueTypeFunction = (
  item,
  { action, formRef, type, originItem },
) => {
  /** 公用的 类型 props */
  const formFieldProps = {
    ...omit(item, [
      'dataIndex',
      'width',
      'formWidth',
      'render',
      'formItemRender',
      'renderText',
      'title',
    ]),
    name: item.name || item.key || item.dataIndex,
    width: (item.formWidth ?? item.width) as 'md',
    render: item?.render
      ? (dom, entity) =>
          item?.render?.(
            dom as React.ReactNode,
            entity as Parameters<NonNullable<typeof item.render>>[1],
            item.index ?? 0,
            action?.current,
            {
              type,
              ...item,
              key: item.key?.toString(),
              formItemProps: item.getFormItemProps?.(),
              fieldProps: item.getFieldProps?.(),
            },
          )
      : undefined,
  } as Omit<ProFormFieldProps, 'fieldProps' | 'formItemProps'>;

  const defaultRender = (newItem?: {
    fieldProps?: Record<string, unknown>;
  }) => {
    const { key, ...rest } = formFieldProps;
    return (
      <ProFormField
        key={key}
        {...rest}
        mode="edit"
        fieldProps={newItem?.fieldProps}
        ignoreFormItem={true}
      />
    );
  };

  const formItemRender = item?.formItemRender
    ? (_: unknown, config: Record<string, unknown>) => {
        const renderConfig: Parameters<
          NonNullable<typeof item.formItemRender>
        >[1] = {
          ...omitUndefined({
            ...config,
            onChange: undefined,
            // Do not hand the wrapper back to user-rendered ProForm fields.
            // Spreading config into one of those fields would recursively call
            // this same formItemRender forever (#9676).
            formItemRender: undefined,
          }),
        } as Parameters<NonNullable<typeof item.formItemRender>>[1];
        // `defaultRender` and `type` are control metadata rather than field
        // props. Keep direct/destructured access for compatibility, but make
        // them non-enumerable so `{...config}` cannot feed a newly-created
        // defaultRender function back into another ProForm field and trigger
        // an update loop (#9676).
        Object.defineProperties(renderConfig, {
          defaultRender: {
            configurable: true,
            enumerable: false,
            value: defaultRender,
          },
          type: {
            configurable: true,
            enumerable: false,
            value: type,
          },
        });
        return item?.formItemRender?.(
          {
            type,
            ...item,
            key: item.key?.toString(),
            formItemProps: item.getFormItemProps?.(),
            fieldProps: item.getFieldProps?.(),
            originProps: originItem,
          },
          renderConfig,
          formRef.current!,
        );
      }
    : undefined;

  const getField = (dependenciesValues?: Record<string, unknown>) => {
    if (item?.formItemRender) {
      const dom = formItemRender?.(null, {});
      if (!dom || item.ignoreFormItem) return dom;
    }

    return (
      <ResolvedField
        {...formFieldProps}
        dependenciesValues={dependenciesValues}
        key={[item.key, item.index || 0].join('-')}
        formItemRender={formItemRender}
      />
    );
  };

  if (item.dependencies) {
    return (
      <ProFormDependency
        name={item.dependencies || []}
        key={item.key as React.Key}
        hidden={item.hidden}
      >
        {getField}
      </ProFormDependency>
    );
  }

  return getField();
};
