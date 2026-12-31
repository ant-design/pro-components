import { get, set } from '@rc-component/util';
import type { FormItemProps } from 'antd';
import { Form } from 'antd';
import { merge } from 'es-toolkit/object';
import React, { useContext, useMemo } from 'react';
import type { NamePath } from '../../../utils/antdTypes';
import { ProFormContext } from '../../../utils/components/ProFormContext';
import { isDeepEqualReact } from '../../../utils/isDeepEqualReact';
import type { ProFormInstance } from '../../BaseForm/typing';
import { FormListContext } from '../List/FormListContext';

declare type RenderChildren<Values = Record<string, unknown>> = (
  values: Values,
  form: ProFormInstance<Values>,
) => React.ReactNode;

export type ProFormDependencyProps<T = Record<string, unknown>> = Omit<
  FormItemProps<unknown>,
  'name' | 'noStyle' | 'children' | 'label'
> & {
  name: NamePath[];
  originDependencies?: NamePath[];
  ignoreFormListField?: boolean;
  children: RenderChildren<T>;
};

const ProFormDependency = <T = Record<string, unknown>,>({
  name: nameList,
  originDependencies = nameList,
  children,
  ignoreFormListField,
  ...rest
}: ProFormDependencyProps<T>) => {
  const context = useContext(ProFormContext);
  // ProFromList 的 field，里面有name和key
  const formListField = useContext(FormListContext);

  // flatten each name into an (string | number)[]
  const flattenNames = useMemo(() => {
    return nameList.map((itemName: NamePath) => {
      const name = [itemName];

      // ignoreFormListField为 true 或 formListField.name === undefined 时
      // 应从全局取值，要将 names 中各项的路径前缀(formListField.listName)忽略
      if (
        !ignoreFormListField &&
        formListField.name !== undefined &&
        formListField.listName?.length
      ) {
        name.unshift(formListField.listName);
      }

      return name.flat(1);
    });
  }, [
    formListField.listName,
    formListField.name,
    ignoreFormListField,
    nameList?.toString(),
  ]);

  return (
    <Form.Item
      {...rest}
      noStyle
      shouldUpdate={(prevValues, nextValues, info) => {
        if (typeof rest.shouldUpdate === 'boolean') {
          return rest.shouldUpdate;
        } else if (typeof rest.shouldUpdate === 'function') {
          return rest.shouldUpdate?.(prevValues, nextValues, info);
        }

        return flattenNames.some((name) => {
          return !isDeepEqualReact(
            get(prevValues, name),
            get(nextValues, name),
          );
        });
      }}
    >
      {(form) => {
        let values: object = {};
        for (let i = 0; i < nameList.length; i++) {
          const itemName = flattenNames[i];
          const originName = originDependencies[i];
          let value = context.getFieldFormatValueObject?.(itemName);
          if (value && Object.keys(value).length) {
            // transform 会生成多余的value，这里需要注入一下
            values = merge(merge({}, values), value);
            if (get(value, itemName)) {
              values = set(values, [originName].flat(1), get(value, itemName));
            }
          } else {
            value = form.getFieldValue?.(itemName);
            if (typeof value !== 'undefined') {
              values = set(values, [originName].flat(1), value);
            }
          }
        }
        return children?.(
          values as T,
          {
            ...form,
            ...context,
          } as ProFormInstance<T>,
        );
      }}
    </Form.Item>
  );
};

ProFormDependency.displayName = 'ProFormDependency';

export default ProFormDependency;
