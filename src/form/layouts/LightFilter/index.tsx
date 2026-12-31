import { FilterOutlined } from '@ant-design/icons';
import { get, omit, set } from '@rc-component/util';
import type {
  FormInstance,
  FormItemProps,
  FormProps,
  PopoverProps,
} from 'antd';
import { ConfigProvider, Form } from 'antd';
import { clsx } from 'clsx';
import React, {
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { useIntl } from '../../../provider';
import { FieldLabel, FilterDropdown } from '../../../utils';
import type { SizeType, TooltipPlacement } from '../../../utils/antdTypes';
import { ProFormContext } from '../../../utils/components/ProFormContext';
import type { CommonFormProps, ProFormInstance } from '../../BaseForm';
import { BaseForm } from '../../BaseForm';
import type { LightFilterFooterRender } from '../../typing';
import { lightFilterFieldComponents } from './lightFilterFieldComponents';
import { LightFilterFieldContext } from './LightFilterFieldContext';
import { renderLightPopoverField } from './renderLightPopoverField';
import { useStyle } from './style';

export type LightFilterLayoutProps<T, U = Record<string, unknown>> = {
  collapse?: boolean;
  collapseLabel?: React.ReactNode;
  variant?: 'outlined' | 'filled' | 'borderless';
  ignoreRules?: boolean;
  footerRender?: LightFilterFooterRender;
  placement?: TooltipPlacement;
  popoverProps?: Omit<
    PopoverProps,
    'children' | 'content' | 'trigger' | 'open' | 'onOpenChange' | 'placement'
  >;
} & Omit<FormProps<T>, 'onFinish' | 'onReset'> &
  CommonFormProps<T, U>;

type FilterNamePath = FormItemProps['name'];
type InternalNamePath = (string | number)[];

type DirectCollapseField = {
  name: NonNullable<FilterNamePath>;
  namePath: InternalNamePath;
  key: string;
  initialValue: unknown;
};

type CollapseFieldEntry = {
  namePath: InternalNamePath;
  value: unknown;
};

const toNamePath = (name: FilterNamePath): InternalNamePath => {
  if (name === undefined || name === null || name === '') return [];
  return Array.isArray(name) ? name : [name];
};

const getNamePathKey = (namePath: InternalNamePath): string =>
  JSON.stringify(namePath);

const isDependencyElement = (child: React.ReactNode): boolean =>
  React.isValidElement(child) &&
  (child.type as { displayName?: string } | undefined)?.displayName ===
    'ProFormDependency';

const hasOwnPath = (source: unknown, namePath: InternalNamePath): boolean => {
  let current: unknown = source;
  for (let i = 0; i < namePath.length; i += 1) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== 'object'
    ) {
      return false;
    }
    const key = namePath[i];
    if (!Object.prototype.hasOwnProperty.call(current, key)) {
      return false;
    }
    current = (current as Record<string | number, unknown>)[key];
  }
  return namePath.length > 0;
};

const getRegisteredPaths = (
  form: FormInstance<Record<string, unknown>>,
): InternalNamePath[] =>
  form
    .getFieldsError()
    .map(({ name }) => name as InternalNamePath)
    .filter((namePath) => namePath.length > 0);

const mergeUniquePaths = (
  ...lists: InternalNamePath[][]
): InternalNamePath[] => {
  const seen = new Set<string>();
  const merged: InternalNamePath[] = [];
  lists.forEach((list) => {
    list.forEach((namePath) => {
      const key = getNamePathKey(namePath);
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(namePath);
      }
    });
  });
  return merged;
};

type FilterElement = React.ReactElement<{
  variant?: string;
  secondary?: boolean;
  name?: FilterNamePath;
  initialValue?: unknown;
  valuePropName?: string;
  label?: React.ReactNode;
  fieldProps?: Record<string, unknown>;
  proFieldProps?: Record<string, unknown>;
  formItemProps?: object;
  children?: React.ReactNode;
}>;

type CollapseFilterFormHandle = {
  validateFields: () => Promise<Record<string, unknown>>;
  getFieldEntries: () => CollapseFieldEntry[];
  resetToInitial: (
    formInitialValues: Record<string, unknown> | undefined,
    directFields: DirectCollapseField[],
    dynamicPaths: InternalNamePath[],
  ) => {
    entries: CollapseFieldEntry[];
    activeDynamicPaths: InternalNamePath[];
  };
};

const CollapseFilterForm = React.forwardRef<
  CollapseFilterFormHandle,
  {
    collapseItems: FilterElement[];
    directCollapseFields: DirectCollapseField[];
    dynamicCollapseNames: InternalNamePath[];
    openVersion: number;
    lightFilterClassName: string;
    hashId: string;
    variant: 'outlined' | 'filled' | 'borderless';
    size?: SizeType;
    layout?: FormProps['layout'];
    placement?: TooltipPlacement;
    outerForm: FormInstance | undefined;
  }
>(
  (
    {
      collapseItems,
      directCollapseFields,
      dynamicCollapseNames,
      openVersion,
      lightFilterClassName,
      hashId,
      variant,
      size,
      layout,
      placement,
      outerForm,
    },
    ref,
  ) => {
    // 折叠弹层使用独立草稿 Form 承载输入态，避免输入时直接写入外层 BaseForm 并触发即时提交；
    // 外层 FieldContext 仍继续向下透传，保留 valueType/transform 等提交元信息注册。
    const [collapseForm] = Form.useForm<Record<string, unknown>>();
    const parentProFormContext = useContext(ProFormContext);
    const outerFormRef = useRef(outerForm);
    outerFormRef.current = outerForm;
    const directFieldsRef = useRef(directCollapseFields);
    directFieldsRef.current = directCollapseFields;
    const dynamicNamesRef = useRef(dynamicCollapseNames);
    dynamicNamesRef.current = dynamicCollapseNames;
    // 记录动态发现字段（未命名包装组件 / ProFormDependency 内字段）首次挂载时的初始值，
    // 避免调用 resetFields() 触发 rc-field-form 递增 resetCount 重建 DOM 节点。
    const dynamicInitialValuesRef = useRef<Map<string, unknown>>(new Map());

    // 折叠区里的 ProFormDependency 依赖折叠字段时应读取草稿表单的实时值，
    // 依赖外部字段时继续回退到外层 ProFormContext。
    const collapseProFormContext = useMemo(
      () => ({
        ...parentProFormContext,
        getFieldFormatValueObject: (
          paramsNameList?: FilterNamePath,
          omitNil?: boolean,
          transformNil?: boolean,
        ) => {
          const namePath = toNamePath(paramsNameList);
          const registeredKeys = new Set(
            getRegisteredPaths(collapseForm).map(getNamePathKey),
          );
          if (
            namePath.length > 0 &&
            registeredKeys.has(getNamePathKey(namePath))
          ) {
            return {};
          }
          return (
            parentProFormContext?.getFieldFormatValueObject?.(
              paramsNameList,
              omitNil,
              transformNil,
            ) ?? {}
          );
        },
      }),
      [parentProFormContext, collapseForm],
    );

    const initialCollapseValues = useMemo(() => {
      const outerStore = outerFormRef.current?.getFieldsValue(true);
      let initial: Record<string, unknown> = {};
      directFieldsRef.current.forEach(({ namePath }) => {
        if (hasOwnPath(outerStore, namePath)) {
          initial = set(
            initial,
            namePath,
            outerFormRef.current?.getFieldValue(namePath),
          );
        }
      });
      return initial;
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        validateFields: () => collapseForm.validateFields(),
        getFieldEntries: () =>
          getRegisteredPaths(collapseForm).map((namePath) => ({
            namePath,
            value: collapseForm.getFieldValue(namePath),
          })),
        resetToInitial: (formInitialValues, directFields, dynamicPaths) => {
          const directByKey = new Map(
            directFields.map((field) => [field.key, field]),
          );
          const registeredPaths = getRegisteredPaths(collapseForm);
          const allPaths = mergeUniquePaths(
            directFields.map((field) => field.namePath),
            registeredPaths,
            dynamicPaths,
          );
          const entries: CollapseFieldEntry[] = allPaths.map((namePath) => {
            const key = getNamePathKey(namePath);
            let nextValue: unknown;
            if (hasOwnPath(formInitialValues, namePath)) {
              nextValue = get(formInitialValues, namePath);
            } else if (directByKey.has(key)) {
              nextValue = directByKey.get(key)?.initialValue;
            } else {
              nextValue = dynamicInitialValuesRef.current.get(key);
            }
            return { namePath, value: nextValue };
          });
          if (entries.length) {
            collapseForm.setFields(
              entries.map(({ namePath, value }) => ({
                name: namePath,
                value,
                errors: [],
                warnings: [],
                touched: false,
              })),
            );
          }
          const activeDynamicPaths = getRegisteredPaths(collapseForm).filter(
            (namePath) => !directByKey.has(getNamePathKey(namePath)),
          );
          return { entries, activeDynamicPaths };
        },
      }),
      [collapseForm],
    );

    // Popover 关闭时 @rc-component/trigger 的 PopupContent 会冻结子树跳过渲染，
    // 用单调递增的 openVersion 确保每次重新打开都能同步主表单已提交值、丢弃未确认草稿。
    useEffect(() => {
      const outerStore = outerFormRef.current?.getFieldsValue(true);
      const directKeys = new Set(
        directFieldsRef.current.map((field) => field.key),
      );
      const registeredPaths = getRegisteredPaths(collapseForm);
      registeredPaths.forEach((namePath) => {
        const key = getNamePathKey(namePath);
        if (
          !directKeys.has(key) &&
          !dynamicInitialValuesRef.current.has(key) &&
          !collapseForm.isFieldTouched(namePath)
        ) {
          dynamicInitialValuesRef.current.set(
            key,
            collapseForm.getFieldValue(namePath),
          );
        }
      });
      const syncPaths = mergeUniquePaths(
        directFieldsRef.current.map((field) => field.namePath),
        dynamicNamesRef.current,
        registeredPaths,
      );
      if (syncPaths.length) {
        collapseForm.setFields(
          syncPaths.map((namePath) => {
            const key = getNamePathKey(namePath);
            const value = hasOwnPath(outerStore, namePath)
              ? outerFormRef.current?.getFieldValue(namePath)
              : directKeys.has(key)
                ? undefined
                : dynamicInitialValuesRef.current.get(key);
            return {
              name: namePath,
              value,
              errors: [],
              warnings: [],
              touched: false,
            };
          }),
        );
      }
    }, [openVersion, collapseForm]);

    return (
      <ProFormContext.Provider value={collapseProFormContext}>
        <Form
          component={false}
          form={collapseForm}
          size={size}
          layout={layout}
          variant={variant === 'borderless' ? undefined : variant}
          initialValues={initialCollapseValues}
        >
          {collapseItems.map((child, index) => {
            const { key } = child;
            const skipClone =
              isDependencyElement(child) || typeof child.type === 'string';
            const { name, fieldProps } = child.props;
            const nameKey = skipClone ? '' : getNamePathKey(toNamePath(name));
            const newPlacement = fieldProps?.placement
              ? fieldProps?.placement
              : placement;
            const collapseVariant =
              fieldProps?.variant ??
              (variant === 'borderless' ? undefined : variant);
            return (
              <div
                className={clsx(`${lightFilterClassName}-line`, hashId)}
                key={key ?? (nameKey || index)}
              >
                {skipClone
                  ? child
                  : React.cloneElement(child, {
                      // 折叠进「更多筛选」弹层的字段助手直接渲染常规表单项，
                      // 不再套第二层 LightWrapper 弹层，避免双层弹窗与值同步错位。
                      initialValue: undefined,
                      proFieldProps: {
                        ...child.props.proFieldProps,
                        light: false,
                      },
                      fieldProps: {
                        ...fieldProps,
                        placement: newPlacement,
                        ...(collapseVariant !== undefined
                          ? { variant: collapseVariant }
                          : {}),
                      },
                    })}
              </div>
            );
          })}
        </Form>
      </ProFormContext.Provider>
    );
  },
);

const LightFilterContainer: React.FC<{
  items: React.ReactNode[];
  prefixCls: string;
  size?: SizeType;
  layout?: FormProps['layout'];
  values: Record<string, unknown>;
  initialValues?: Record<string, unknown>;
  onValuesChange: (entries: CollapseFieldEntry[]) => void;
  collapse?: boolean;
  collapseLabel?: React.ReactNode;
  variant?: 'outlined' | 'filled' | 'borderless';
  footerRender?: LightFilterFooterRender;
  placement?: TooltipPlacement;
  popoverProps?: Omit<
    PopoverProps,
    'children' | 'content' | 'trigger' | 'open' | 'onOpenChange' | 'placement'
  >;
}> = (props) => {
  const {
    items,
    prefixCls,
    size = 'middle',
    layout,
    collapse,
    collapseLabel,
    onValuesChange,
    variant = 'borderless',
    values,
    initialValues,
    footerRender,
    placement,
    popoverProps,
  } = props;
  const intl = useIntl();
  const outerForm = Form.useFormInstance();
  const lightFilterClassName = `${prefixCls}-light-filter`;
  const { wrapSSR, hashId } = useStyle(lightFilterClassName);

  const [open, setOpen] = useState<boolean>(false);
  const [openVersion, setOpenVersion] = useState<number>(0);
  const [dynamicCollapseNames, setDynamicCollapseNames] = useState<
    InternalNamePath[]
  >([]);
  const dynamicCollapseKeysRef = useRef<string>('[]');
  const collapseFormRef = useRef<CollapseFilterFormHandle>(null);

  const { collapseItems, outsideItems } = useMemo(() => {
    const collapseItemsArr: FilterElement[] = [];
    const outsideItemsArr: FilterElement[] = [];
    (items as FilterElement[]).forEach((item) => {
      const { secondary } = item.props || {};
      if (secondary || collapse) {
        collapseItemsArr.push(item);
      } else {
        outsideItemsArr.push(item);
      }
    });
    return {
      collapseItems: collapseItemsArr,
      outsideItems: outsideItemsArr,
    };
  }, [props.items, collapse]);

  const directCollapseFields = useMemo<DirectCollapseField[]>(() => {
    const fieldMap = new Map<string, DirectCollapseField>();
    collapseItems.forEach((child) => {
      if (isDependencyElement(child)) return;
      const name = child?.props?.name;
      const namePath = toNamePath(name);
      if (!namePath.length) return;
      const key = getNamePathKey(namePath);
      fieldMap.set(key, {
        name: name as NonNullable<FilterNamePath>,
        namePath,
        key,
        initialValue: child.props.initialValue,
      });
    });
    return Array.from(fieldMap.values());
  }, [collapseItems]);

  const directCollapseKeySet = useMemo(
    () => new Set(directCollapseFields.map((field) => field.key)),
    [directCollapseFields],
  );

  const syncDynamicCollapseNames = (nextPaths: InternalNamePath[]) => {
    const uniquePaths = mergeUniquePaths(nextPaths);
    const nextSignature = JSON.stringify(uniquePaths.map(getNamePathKey));
    if (nextSignature === dynamicCollapseKeysRef.current) return;
    dynamicCollapseKeysRef.current = nextSignature;
    // 在写回外层并提交前同步挂载动态发现字段的占位 Form.Item，确保 BaseForm.onFinish 收集到它们。
    flushSync(() => {
      setDynamicCollapseNames(uniquePaths);
    });
  };

  const collapseLabelNode = useMemo(() => {
    if (collapseLabel) return collapseLabel;
    if (collapse) {
      return (
        <FilterOutlined
          className={clsx(`${lightFilterClassName}-collapse-icon`, hashId)}
        />
      );
    }
    return (
      <FieldLabel
        variant={variant}
        size={size}
        label={intl.getMessage('form.lightFilter.more', '更多筛选')}
      />
    );
  }, [
    collapseLabel,
    collapse,
    lightFilterClassName,
    hashId,
    variant,
    size,
    intl,
  ]);

  return wrapSSR(
    <div
      className={clsx(
        lightFilterClassName,
        hashId,
        `${lightFilterClassName}-${size}`,
        {
          [`${lightFilterClassName}-effective`]: Object.keys(values).some(
            (key) =>
              Array.isArray(values[key]) ? values[key].length > 0 : values[key],
          ),
        },
      )}
    >
      <div className={clsx(`${lightFilterClassName}-container`, hashId)}>
        {outsideItems.map((child, index) => {
          if (!child?.props) {
            return child;
          }
          const { key } = child;
          const { fieldProps } = child?.props || {};
          const newPlacement = fieldProps?.placement
            ? fieldProps?.placement
            : placement;

          return (
            <div
              className={clsx(`${lightFilterClassName}-item`, hashId)}
              key={key || index}
            >
              {React.cloneElement(child, {
                fieldProps: {
                  ...child.props.fieldProps,
                  placement: newPlacement,
                  // 字段显式设置的 fieldProps.variant 优先，其次容器解析出的 variant
                  variant: child.props.fieldProps?.variant ?? variant,
                },
                proFieldProps: {
                  ...child.props.proFieldProps,
                  label: child.props.label,
                  variant,
                },
                variant: child.props.variant ?? variant,
              })}
            </div>
          );
        })}
        {collapseItems.length ? (
          <div
            className={clsx(`${lightFilterClassName}-item`, hashId)}
            key="more"
          >
            {/* 在外层 BaseForm 中保留折叠字段的 store 注册，确保提交时包含已确认的折叠字段 */}
            {directCollapseFields.map((field) => (
              <Form.Item
                key={field.key}
                name={field.name}
                initialValue={field.initialValue}
                noStyle
              />
            ))}
            {dynamicCollapseNames
              .filter(
                (namePath) =>
                  !directCollapseKeySet.has(getNamePathKey(namePath)),
              )
              .map((namePath) => (
                <Form.Item
                  key={getNamePathKey(namePath)}
                  name={namePath}
                  noStyle
                />
              ))}
            <FilterDropdown
              padding={24}
              open={open}
              onOpenChange={(nextOpen) => {
                if (nextOpen) {
                  setOpenVersion((prev) => prev + 1);
                }
                setOpen(nextOpen);
              }}
              placement={placement}
              popoverProps={popoverProps}
              label={collapseLabelNode}
              footerRender={footerRender}
              footer={{
                clearText: intl.getMessage('tableForm.reset', '重置'),
                onConfirm: async () => {
                  try {
                    await collapseFormRef.current?.validateFields();
                  } catch {
                    return;
                  }
                  const entries =
                    collapseFormRef.current?.getFieldEntries() ?? [];
                  const activeDynamicPaths = entries
                    .map((entry) => entry.namePath)
                    .filter(
                      (namePath) =>
                        !directCollapseKeySet.has(getNamePathKey(namePath)),
                    );
                  syncDynamicCollapseNames(activeDynamicPaths);
                  onValuesChange(entries);
                  setOpen(false);
                },
                onClear: () => {
                  const result = collapseFormRef.current?.resetToInitial(
                    initialValues,
                    directCollapseFields,
                    dynamicCollapseNames,
                  );
                  syncDynamicCollapseNames(result?.activeDynamicPaths ?? []);
                  onValuesChange(result?.entries ?? []);
                },
              }}
            >
              <CollapseFilterForm
                ref={collapseFormRef}
                collapseItems={collapseItems}
                directCollapseFields={directCollapseFields}
                dynamicCollapseNames={dynamicCollapseNames}
                openVersion={openVersion}
                lightFilterClassName={lightFilterClassName}
                hashId={hashId}
                variant={variant}
                size={size}
                layout={layout}
                placement={placement}
                outerForm={outerForm}
              />
            </FilterDropdown>
          </div>
        ) : null}
      </div>
    </div>,
  );
};

function LightFilterComponent<T = Record<string, unknown>>(
  props: LightFilterLayoutProps<T>,
) {
  const {
    size,
    collapse,
    collapseLabel,
    initialValues,
    onValuesChange,
    form: userForm,
    placement,
    formRef: userFormRef,
    variant,
    footerRender,
    popoverProps,
    ignoreRules,
    ...reset
  } = props;
  const { getPrefixCls, variant: globalVariant } = useContext(
    ConfigProvider.ConfigContext,
  );
  const prefixCls = getPrefixCls('pro-form');
  // 对齐 antd useVariant 的合并顺序（props > 组件级 config > 全局 variant > 默认）：
  // 未显式设置时跟随 ConfigProvider 的全局 variant，light 体系兜底仍是 borderless
  const mergedVariant =
    variant ??
    (globalVariant === 'outlined' ||
    globalVariant === 'filled' ||
    globalVariant === 'borderless'
      ? globalVariant
      : 'borderless');
  const [values, setValues] = useState<Record<string, unknown>>(() => {
    return { ...initialValues };
  });
  const formRef = useRef<ProFormInstance<T>>();

  // deps 必须是 []：formRef.current 是 mutable value，变化不触发 React 更新，
  // 放入 deps 无意义，且会导致每次渲染都重新执行。
  useImperativeHandle(userFormRef, () => formRef.current!, []);

  const lightFilterFieldContextValue = useMemo(
    () => ({ renderLightPopoverField }),
    [],
  );

  return (
    <LightFilterFieldContext.Provider value={lightFilterFieldContextValue}>
      <BaseForm
        size={size}
        formComponentType="LightFilter"
        initialValues={initialValues}
        form={userForm}
        contentRender={(items) => {
          const flatItems = items?.flatMap((item) => {
            if (!React.isValidElement<{ children?: React.ReactNode }>(item))
              return item;
            if (
              (item.type as { displayName?: string })?.displayName ===
              'ProForm-Group'
            ) {
              return item.props.children;
            }
            return item;
          });
          const filterItems = flatItems?.map((item) => {
            if (!ignoreRules || !React.isValidElement(item)) return item;
            return React.cloneElement(item as FilterElement, {
              ...(item.props as Record<string, unknown>),
              formItemProps: {
                ...(item as FilterElement).props.formItemProps,
                rules: [],
              },
            });
          });
          return (
            <LightFilterContainer
              prefixCls={prefixCls}
              items={filterItems}
              size={size}
              layout={reset.layout}
              variant={mergedVariant}
              collapse={collapse}
              collapseLabel={collapseLabel}
              placement={placement}
              popoverProps={popoverProps}
              values={values || {}}
              initialValues={initialValues}
              footerRender={footerRender}
              onValuesChange={(entries: CollapseFieldEntry[]) => {
                let changedValues: Record<string, unknown> = {};
                // 按叶子路径逐项写回外层表单，避免数组路径的局部对象整体替换同数组外部兄弟字段。
                entries.forEach(({ namePath, value }) => {
                  formRef.current?.setFieldValue(
                    namePath as Parameters<
                      ProFormInstance<T>['setFieldValue']
                    >[0],
                    value,
                  );
                  changedValues = set(changedValues, namePath, value);
                });
                const newAllValues =
                  (formRef.current?.getFieldsValue?.() as Record<
                    string,
                    unknown
                  >) || {
                    ...values,
                    ...changedValues,
                  };
                setValues(newAllValues);
                formRef.current?.submit();
                if (onValuesChange) {
                  onValuesChange(
                    changedValues as Partial<T>,
                    newAllValues as T,
                  );
                }
              }}
            />
          );
        }}
        formRef={formRef}
        formItemProps={{
          colon: false,
          // @ts-expect-error antd 6 accepts logical alignment before its FormLabelAlign declaration does.
          labelAlign: 'start',
        }}
        fieldProps={{
          style: {
            width: undefined,
          },
        }}
        {...omit({ ...reset } as typeof reset & { labelWidth?: number }, [
          'labelWidth',
        ])}
        onValuesChange={(changedValues, allValues) => {
          setValues((prev) => ({ ...prev, ...allValues }));
          onValuesChange?.(changedValues, allValues);
          formRef.current?.submit();
        }}
      />
    </LightFilterFieldContext.Provider>
  );
}

type LightFilterType = typeof LightFilterComponent &
  typeof lightFilterFieldComponents;
const LightFilter = LightFilterComponent as LightFilterType;
Object.assign(LightFilter, lightFilterFieldComponents);
(LightFilter as { displayName?: string }).displayName = 'LightFilter';

export { LightFilter };
export default LightFilter;
export type { LightFilterLayoutProps as LightFilterProps };
