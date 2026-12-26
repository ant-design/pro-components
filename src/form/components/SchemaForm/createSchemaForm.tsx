import type { FormProps } from 'antd';
import { Form } from 'antd';
import React, {
  useCallback,
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { mergeWithBuiltinValueTypeMap } from '../../../field/ValueTypeToComponent';
import ProConfigContext, { ProConfigProvider } from '../../../provider';
import {
  LabelIconTip,
  omitUndefined,
  runFunction,
  stringify,
  useDeepCompareMemo,
  useLatest,
  useReactiveRef,
  useRefFunction,
} from '../../../utils';
import type { ProFormInstance } from '../../BaseForm/typing';
import type { ProFormProps } from '../../layouts';
import { CompactFilter } from '../../layouts/CompactFilter';
import LightFilter from '../../layouts/LightFilter';
import { ProForm } from '../../layouts/ProForm';
import { QueryFilter } from '../../layouts/QueryFilter';
import type {
  FormSchema,
  ItemType,
  ProFormColumnsType,
  ProFormLayoutType,
  ProFormRenderValueTypeHelpers,
} from './typing';
import { renderValueType } from './valueType';

// Table search supports these four layouts. Keep the remaining layouts in
// the public SchemaForm entry so Table never imports them.
export const searchLayouts = {
  QueryFilter,
  LightFilter,
  CompactFilter,
  Form: ProForm,
};

type SchemaLayouts = Partial<
  Record<NonNullable<ProFormLayoutType>, React.ElementType>
>;

export function createSchemaForm(layouts: SchemaLayouts) {
  return function BetaSchemaForm<T, ValueType = 'text'>(
    props: FormSchema<T, ValueType>,
  ) {
    const {
      columns,
      layoutType = 'Form',
      type = 'form',
      action,
      shouldUpdate = (pre, next) => stringify(pre) !== stringify(next),
      formRef: propsFormRef,
      ...restProps
    } = props;

    const FormRenderComponents = (layouts[layoutType] || ProForm) as React.FC<
      ProFormProps<T>
    >;

    const [form] = Form.useForm();
    const formInstance = Form.useFormInstance();

    const [, forceUpdate] = useState<[]>([]);
    const [formDomsVersion, updatedFormDoms] = useState(0);

    const formRef = useReactiveRef<ProFormInstance<T> | undefined>(
      props.form || formInstance || form,
    );
    const oldValuesRef = useRef<T>();
    const propsRef = useLatest(props);
    const handlingValuesChangeRef = useRef(false);
    const wrappedSubmitFormsRef = useRef(new WeakSet<object>());

    const wrapSubmitDuringValuesChange = useRefFunction(
      (initForm: ProFormInstance<T>) => {
        if (wrappedSubmitFormsRef.current.has(initForm)) return;
        const nativeSubmit = initForm.submit.bind(initForm);
        initForm.submit = () => {
          if (handlingValuesChangeRef.current) {
            queueMicrotask(nativeSubmit);
            return;
          }
          nativeSubmit();
        };
        wrappedSubmitFormsRef.current.add(initForm);
      },
    );

    /**
     * 生成子项，方便被 table 接入
     *
     * @param items
     * @param listContext #8561 formList 按行求值时携带的行号上下文，
     *   供函数式 title / fieldProps / formItemProps 消费
     */
    const genItems: ProFormRenderValueTypeHelpers<T, ValueType>['genItems'] =
      useRefFunction(
        (
          items: ProFormColumnsType<T, ValueType>[],
          listContext?: { rowIndex?: number },
        ) => {
          const rowIndex = listContext?.rowIndex;
          /**
           * #8561 带行号递归（formList > group > field 等多层嵌套）时，
           * helpers 里的 genItems 保持行号上下文，保证 rowIndex 不在中间层丢失
           */
          const contextBoundGenItems =
            rowIndex !== undefined
              ? (
                  its: ProFormColumnsType<T, ValueType>[],
                  nestedContext?: { rowIndex?: number },
                ) => genItems(its, nestedContext ?? { rowIndex })
              : genItems;
          return items
            .filter((originItem) => {
              return !(originItem.hideInForm && type === 'form');
            })
            .sort((a, b) => {
              if (b.order || a.order) {
                return (b.order || 0) - (a.order || 0);
              }
              return (b.index || 0) - (a.index || 0);
            })
            .map((originItem, index) => {
              const title = runFunction(
                originItem.title,
                originItem,
                'form',
                <LabelIconTip
                  label={originItem.title as string}
                  tooltip={originItem.tooltip}
                />,
                rowIndex,
              );

              const item = omitUndefined({
                title,
                label: title,
                name: originItem.name,
                valueType: runFunction(originItem.valueType, {}),
                key: originItem.key || originItem.dataIndex || index,
                columns: originItem.columns,
                valueEnum: originItem.valueEnum,
                dataIndex: originItem.dataIndex || originItem.key,
                initialValue: originItem.initialValue,
                width: originItem.width,
                formWidth: originItem.formWidth,
                index: originItem.index,
                readonly: originItem.readonly,
                // #8397:hidden 需要透传到字段级 props,QueryFilter 依据它跳过 Col 占位
                hidden: originItem.hidden,
                colSize: originItem.colSize,
                colProps: originItem.colProps,
                rowProps: originItem.rowProps,
                className: originItem.className,
                tooltip: originItem.tooltip,
                dependencies: originItem.dependencies,
                proFieldProps: originItem.proFieldProps,
                ignoreFormItem: originItem.ignoreFormItem,
                getFieldProps: originItem.fieldProps
                  ? () =>
                      runFunction(originItem.fieldProps, formRef.current, {
                        ...originItem,
                        type,
                        rowIndex,
                      })
                  : undefined,
                getFormItemProps: originItem.formItemProps
                  ? () =>
                      runFunction(originItem.formItemProps, formRef.current, {
                        ...originItem,
                        type,
                        rowIndex,
                      })
                  : undefined,
                render: originItem.render,
                formItemRender: originItem.formItemRender,
                renderText: originItem.renderText,
                request: originItem.request,
                params: originItem.params,
                transform: originItem.transform,
                convertValue: originItem.convertValue,
                debounceTime: originItem.debounceTime,
                defaultKeyWords: originItem.defaultKeyWords,
              }) as ItemType<T, ValueType>;

              return renderValueType(item, {
                action,
                type,
                originItem,
                formRef,
                genItems: contextBoundGenItems,
              });
            })
            .filter((field) => {
              return Boolean(field);
            });
        },
      );

    const onValuesChange: FormProps<T>['onValuesChange'] = useCallback(
      (changedValues: Partial<T>, values: T) => {
        const { onValuesChange: propsOnValuesChange } = propsRef.current;
        if (
          shouldUpdate === true ||
          (typeof shouldUpdate === 'function' &&
            shouldUpdate(values, oldValuesRef.current))
        ) {
          updatedFormDoms((version) => version + 1);
        }
        oldValuesRef.current = values;
        handlingValuesChangeRef.current = true;
        try {
          propsOnValuesChange?.(changedValues, values);
        } finally {
          handlingValuesChangeRef.current = false;
        }
      },
      [propsRef, shouldUpdate],
    );

    const formChildrenDoms = useDeepCompareMemo(() => {
      // like StepsForm's columns but not only for StepsForm
      if (columns.length && Array.isArray(columns[0])) return;
      return genItems(columns as ProFormColumnsType<T, ValueType>[]);
    }, [
      columns,
      restProps?.open,
      action,
      type,
      formDomsVersion,
      formRef.current,
    ]);

    /**
     * Append layoutType component specific props
     */
    const specificProps = useDeepCompareMemo(() => {
      if (layoutType === 'StepsForm') {
        return {
          SchemaForm: BetaSchemaForm,
          forceUpdate,
          columns: columns as ProFormColumnsType<T, ValueType>[][],
        };
      }

      return {};
    }, [columns, layoutType]);

    useImperativeHandle(propsFormRef, () => {
      return formRef.current;
    }, [formRef.current]);

    const context = useContext(ProConfigContext);
    // Keep the merged map stable so nested ProField consumers are not remounted
    // on every parent render (same as ProTable / ProDescriptions).
    const valueTypeMap = useMemo(
      () => mergeWithBuiltinValueTypeMap(context.valueTypeMap),
      [context.valueTypeMap],
    );

    return (
      <ProConfigProvider valueTypeMap={valueTypeMap}>
        <FormRenderComponents
          {...specificProps}
          {...restProps}
          onInit={(_, initForm) => {
            wrapSubmitDuringValuesChange(initForm);
            if (propsFormRef) {
              (
                propsFormRef as React.MutableRefObject<ProFormInstance<T>>
              ).current = initForm;
            }
            restProps?.onInit?.(_, initForm);
            formRef.current = initForm;
          }}
          form={props.form || form}
          formRef={formRef}
          onValuesChange={onValuesChange}
        >
          {formChildrenDoms}
        </FormRenderComponents>
      </ProConfigProvider>
    );
  };
}
