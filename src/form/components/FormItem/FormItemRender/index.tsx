import { Form } from 'antd';
import React from 'react';
import ProFormItem from '../index';

function getEventValue(value: unknown, key: string) {
  const target = (value as { target?: Record<string, unknown> } | null)?.target;
  return target ? target[key] : value;
}
interface ControlPropsType<V = unknown> {
  id: string;
  value: V;
  onChange: (value: V, ...args: unknown[]) => void;
}

export type WithControlPropsType<T = object> = T &
  Partial<ControlPropsType<T extends { value?: infer V } ? V : unknown>>;

interface ControlModelType<Value = unknown> {
  value: Value;
  onChange: (value: unknown) => void;
}
interface FormControlProps {
  valuePropName?: string;
  trigger?: string;
}
interface FormControlMultiProps extends FormControlProps {
  name: string;
}
type ControlName<T> = T extends string
  ? T
  : T extends FormControlMultiProps
    ? T['name']
    : never;

function getControlConfigProps(props: Partial<FormControlMultiProps> = {}): {
  valuePropName: string;
  trigger: string;
  name: string;
} {
  const valuePropName = props.valuePropName || 'value';
  const trigger = props.trigger || 'onChange';
  const name = props.name ?? '';
  return {
    valuePropName,
    trigger,
    name,
  };
}

export function useControlModel<T extends FormControlProps, V = unknown>(
  { value, onChange, id }: WithControlPropsType<{ value?: V }>,
  model?: T,
): ControlModelType<V>;
export function useControlModel<
  const T extends readonly (string | FormControlMultiProps)[],
  V = unknown,
>(
  { value, onChange, id }: WithControlPropsType<{ value?: V }>,
  model?: T,
): {
  [P in ControlName<T[number]>]: ControlModelType<
    P extends keyof V ? V[P] : unknown
  >;
};
export function useControlModel<
  T extends FormControlProps | (string | FormControlMultiProps)[] =
    FormControlProps,
>({ value, onChange }: WithControlPropsType, model?: T): unknown {
  if (!Array.isArray(model)) {
    const p = getControlConfigProps(model);
    return {
      [p.valuePropName]: value,
      [p.trigger]: (e: unknown) => {
        onChange?.(getEventValue(e, p.valuePropName));
      },
    };
  }

  const values = value as Record<string, unknown> | undefined;
  return model.reduce(
    (acc, k) => {
      const p = getControlConfigProps(typeof k === 'string' ? {} : k);
      const name = p.name || (k as string);
      acc[name] = {
        [p.valuePropName]: values?.[name],
        [p.trigger]: (v: unknown) => {
          onChange?.({
            ...values,
            [name]: getEventValue(v, p.valuePropName),
          });
        },
      };
      return acc;
    },
    {} as Record<string, unknown>,
  );
}

export type FormControlFC<P> = (
  props: WithControlPropsType<P>,
) => React.ReactNode;

type FormControlInjectProps = ReturnType<typeof Form.Item.useStatus> & {
  id: string;
  value: unknown;
  onChange: (value: unknown) => void;
  [x: string]: unknown;
};

/**
 * 用在 ProForm.Item 或 Form.Item 于 表单项之间的，用于劫持渲染的函数
 * ``` tsx
 * <Form.Item name='name' label='名称'>
 *   <FormControlRender>
 *   {
 *     formItemProps => (
 *       <div>
 *         <span>prefix</span>
 *         <Input {...formItemProps} />
 *       </div>
 *     )
 *   }
 *   </FormControlRender>
 * </Form.Item>
 * ```
 */
export function FormControlRender(
  props: WithControlPropsType<{
    children: (props: FormControlInjectProps) => React.ReactNode;
  }>,
) {
  const { children, ...restProps } = props;
  const { status, errors, warnings } = Form.Item.useStatus();
  return children({
    status,
    errors,
    warnings,
    ...(restProps as ControlPropsType),
  });
}

/**
 * 提取props中的 value 和 onChange 属性
 */
type ControlValueProps<V> = { value: V; onChange(value: V): void; id?: string };
export function pickControlProps<V>(props: ControlValueProps<V>) {
  return {
    value: props.value,
    onChange: (value: unknown) =>
      props.onChange(getEventValue(value, 'value') as V),
  };
}

const ARIA_CONTROL_ATTRS = [
  'aria-describedby',
  'aria-invalid',
  'aria-required',
] as const;

/**
 * 提取 props 中的 value、onChange、id 及无障碍属性（aria-describedby、aria-invalid、aria-required）
 */
export function pickControlPropsWithId<V>(
  props: ControlValueProps<V> & Record<string, unknown>,
) {
  const ariaAttrs = ARIA_CONTROL_ATTRS.reduce(
    (acc, key) => {
      if (typeof props[key] === 'boolean' || typeof props[key] === 'string') {
        acc[key] = props[key];
      }
      return acc;
    },
    {} as Record<string, string | boolean>,
  );
  return {
    ...pickControlProps(props),
    id: props.id,
    ...ariaAttrs,
  };
}

/**
 * 用于包裹ProForm.Item Form.Item，使其可以使用render props的形式
 * @description 用法
 * const FormItem = withFormItemRender(用于包裹ProForm.Item)
 * ``` tsx
 * <FormItem name='name' label='名称'>
 *   {
 *     formItemProps => (
 *       <div>
 *         <span>prefix</span>
 *         <Input {...formItemProps} />
 *       </div>
 *     )
 *   }
 * </FormItem>
 * ```
 */
export function withFormItemRender<T extends React.ElementType>(
  Comp: T,
): React.FC<
  Omit<React.ComponentProps<T>, 'children'> & {
    children: (formItemProps: FormControlInjectProps) => React.ReactNode;
  }
> {
  const Component: React.ElementType = Comp;
  return function (props) {
    const { children, ...restProps } = props;

    return (
      <Component {...restProps}>
        <FormControlRender>{children}</FormControlRender>
      </Component>
    );
  };
}

/**
 * 用 withFormItemRender 加工Form.Item，使其拥有render props能力，同时暴露出 status 属性方便自定义组件校验使用
 *
 * ``` tsx
 *   <FormItemRender name='name' label='名称'>
 *   {
 *     formItemProps => (
 *       <div>
 *         <h3>prefix</h3>
 *         <textarea {...formItemProps} style={{ borderColor: formItemProps.status === 'error' ? 'red' : undefined }} />
 *       </div>
 *     )
 *   }
 *   </FormItemRender>
 * ```
 */
export const FormItemRender = withFormItemRender(Form.Item);

/**
 * 用 withFormItemRender 加工 ProForm.Item，使其拥有render props能力，同时暴露出 status 属性方便自定义组件校验使用
 * ``` tsx
 *   <ProFormItemRender name='name' label='名称'>
 *   {
 *     formItemProps => (
 *       <div>
 *         <h3>prefix</h3>
 *         <textarea {...formItemProps} style={{ borderColor: formItemProps.status === 'error' ? 'red' : undefined }} />
 *       </div>
 *     )
 *   }
 *   </ProFormItemRender>
 * ```
 */
export const ProFormItemRender: ReturnType<
  typeof withFormItemRender<typeof ProFormItem>
> = withFormItemRender(ProFormItem);
