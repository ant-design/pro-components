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
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { useIntl } from '../../../provider';
import {
  conversionMomentValue,
  FieldLabel,
  FilterDropdown,
  ProFormContext,
  transformKeySubmitValue,
} from '../../../utils';
import type { SizeType, TooltipPlacement } from '../../../utils/antdTypes';
import type {
  ProFieldValueType,
  SearchTransformKeyFn,
} from '../../../utils/typing';
import type {
  CommonFormProps,
  ProFormInstance,
  ProFormRef,
} from '../../BaseForm';
import { BaseForm } from '../../BaseForm';
import FieldContext from '../../FieldContext';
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

const isProFieldElement = (child: React.ReactNode): boolean => {
  if (!React.isValidElement(child)) return false;
  const displayName = (child.type as { displayName?: string } | undefined)
    ?.displayName;
  return (
    displayName === 'LightFilterField' ||
    displayName === 'CompactFilterField' ||
    displayName === 'ProFormComponent'
  );
};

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

const isStrictDescendantPath = (
  childPath: InternalNamePath,
  ancestorPath: InternalNamePath,
): boolean =>
  childPath.length > ancestorPath.length &&
  ancestorPath.every((segment, index) => childPath[index] === segment);

const isSameOrDescendantPath = (
  targetPath: InternalNamePath,
  registeredPath: InternalNamePath,
): boolean =>
  targetPath.length >= registeredPath.length &&
  registeredPath.every((segment, index) => targetPath[index] === segment);

/**
 * 过滤掉已被父级路径（如 ProFormList 的父路径 `['users']`）覆盖的后代字段路径，
 * 避免重置或重开同步时在清空父列表后再给 `['users', 0, 'name']` 写值导致空行复活。
 */
const pruneDescendantPaths = (paths: InternalNamePath[]): InternalNamePath[] =>
  paths.filter(
    (path) => !paths.some((other) => isStrictDescendantPath(path, other)),
  );

const isPlainStoreObject = (val: unknown): val is Record<string, unknown> => {
  if (val === null || typeof val !== 'object') return false;
  const proto = Object.getPrototypeOf(val);
  return proto === Object.prototype || proto === null;
};

const cloneStoreValue = (val: unknown): unknown => {
  if (Array.isArray(val)) return val.map(cloneStoreValue);
  if (isPlainStoreObject(val)) {
    const cloned: Record<string, unknown> = {};
    Object.keys(val).forEach((key) => {
      cloned[key] = cloneStoreValue(val[key]);
    });
    return cloned;
  }
  return val;
};

const deletePathInClone = (
  target: Record<string, unknown>,
  namePath: InternalNamePath,
): void => {
  let current: unknown = target;
  for (let i = 0; i < namePath.length - 1; i += 1) {
    if (!current || typeof current !== 'object') return;
    current = (current as Record<string | number, unknown>)[namePath[i]];
  }
  if (current && typeof current === 'object') {
    delete (current as Record<string | number, unknown>)[
      namePath[namePath.length - 1]
    ];
  }
};

/**
 * 从外层 store/initialValues 构造草稿表单种子值：剔除外显字段路径，
 * 同时保留晚挂载动态字段（如 ProFormDependency 条件渲染字段）的外层初值。
 */
const buildSeedStore = (
  source: unknown,
  outsidePaths: InternalNamePath[],
): Record<string, unknown> => {
  if (!isPlainStoreObject(source)) return {};
  const cloned = cloneStoreValue(source) as Record<string, unknown>;
  outsidePaths.forEach((path) => {
    deletePathInClone(cloned, path);
  });
  return cloned;
};

/**
 * 弹层展开期间监听外层 Form 变更并通知草稿区重新评估外部依赖，
 * 不触碰草稿表单中未确认的输入值。
 */
const OuterStoreWatcher: React.FC<{ onChange: () => void }> = ({
  onChange,
}) => {
  const outerValues = Form.useWatch([], { preserve: true });
  const isFirstRef = useRef(true);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (isFirstRef.current) {
      isFirstRef.current = false;
      return;
    }
    onChangeRef.current();
  }, [outerValues]);

  return null;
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
    outsidePaths: InternalNamePath[];
    openVersion: number;
    externalDepVersion: number;
    lightFilterClassName: string;
    hashId: string;
    variant: 'outlined' | 'filled' | 'borderless';
    size?: SizeType;
    layout?: FormProps['layout'];
    placement?: TooltipPlacement;
    dateFormatter: CommonFormProps['dateFormatter'];
    omitNil: boolean;
    outerForm: FormInstance | undefined;
  }
>(
  (
    {
      collapseItems,
      directCollapseFields,
      dynamicCollapseNames,
      outsidePaths,
      openVersion,
      externalDepVersion,
      lightFilterClassName,
      hashId,
      variant,
      size,
      layout,
      placement,
      dateFormatter,
      omitNil,
      outerForm,
    },
    ref,
  ) => {
    // 折叠弹层使用独立草稿 Form 承载输入态，避免输入时直接写入外层 BaseForm 并触发即时提交；
    // 通过拦截 FieldContext 与 ProFormContext，保留 valueType/transform/ProFormList/ProFormDependency 语义。
    const [collapseForm] = Form.useForm<Record<string, unknown>>();
    const parentProFormContext = useContext(ProFormContext);
    const parentFieldContext = useContext(FieldContext);
    const outerFormRef = useRef(outerForm);
    outerFormRef.current = outerForm;
    const directFieldsRef = useRef(directCollapseFields);
    directFieldsRef.current = directCollapseFields;
    const dynamicNamesRef = useRef(dynamicCollapseNames);
    dynamicNamesRef.current = dynamicCollapseNames;
    const outsidePathsRef = useRef(outsidePaths);
    outsidePathsRef.current = outsidePaths;
    // 记录动态发现字段（未命名包装组件 / ProFormDependency 内字段）首次挂载时的初始值，
    // 避免调用 resetFields() 触发 rc-field-form 递增 resetCount 重建 DOM 节点。
    const dynamicInitialValuesRef = useRef<Map<string, unknown>>(new Map());
    const collapseFieldsValueTypeRef = useRef<
      Record<
        string,
        { valueType?: ProFieldValueType; dateFormat?: string } | unknown
      >
    >({});
    const collapseTransformKeyRef = useRef<
      Record<string, SearchTransformKeyFn | unknown>
    >({});

    const formatDraftValues = useCallback(
      (
        rawValues: Record<string, unknown>,
        paramsOmitNil: boolean,
        transformNil?: boolean,
      ): Record<string, unknown> =>
        transformKeySubmitValue(
          conversionMomentValue(
            rawValues,
            dateFormatter ?? 'string',
            collapseFieldsValueTypeRef.current as Parameters<
              typeof conversionMomentValue
            >[2],
            paramsOmitNil,
            undefined,
            collapseTransformKeyRef.current as Parameters<
              typeof conversionMomentValue
            >[5],
          ),
          collapseTransformKeyRef.current as Parameters<
            typeof transformKeySubmitValue
          >[1],
          paramsOmitNil,
          transformNil,
        ) as Record<string, unknown>,
      [dateFormatter],
    );

    const isCollapsePath = useCallback(
      (targetPath: InternalNamePath): boolean =>
        targetPath.length > 0 &&
        getRegisteredPaths(collapseForm).some((registered) =>
          isSameOrDescendantPath(targetPath, registered),
        ),
      [collapseForm],
    );

    const getCollapseFieldFormatValueObject = useCallback(
      (
        paramsNameList?: FilterNamePath,
        omitNilParam?: boolean,
        transformNil?: boolean,
      ): Record<string, unknown> => {
        const namePath = toNamePath(paramsNameList);
        if (isCollapsePath(namePath)) {
          const value = collapseForm.getFieldValue(namePath);
          const obj = set({}, namePath, value);
          return formatDraftValues(
            obj,
            omitNilParam !== undefined ? omitNilParam : omitNil,
            transformNil,
          );
        }
        return (
          (parentProFormContext?.getFieldFormatValueObject?.(
            paramsNameList,
            omitNilParam,
            transformNil,
          ) as Record<string, unknown> | undefined) ?? {}
        );
      },
      [
        collapseForm,
        formatDraftValues,
        isCollapsePath,
        omitNil,
        parentProFormContext,
      ],
    );

    // 折叠区里的 ProFormList 行操作（如复制）读取 formRef.current.getFieldValue 时，
    // 优先命中草稿表单实时值，非折叠路径继续回退到外层表单实例。
    const collapseFormProxy = useMemo<ProFormRef<Record<string, unknown>>>(
      () => ({
        ...collapseForm,
        getFieldValue: (name: FilterNamePath) => {
          const namePath = toNamePath(name);
          if (isCollapsePath(namePath)) {
            return collapseForm.getFieldValue(namePath);
          }
          return parentProFormContext?.formRef?.current?.getFieldValue?.(name);
        },
        getFieldsValue: ((nameList?: unknown, filterFunc?: unknown) =>
          nameList === true && !filterFunc
            ? {
                ...(parentProFormContext?.formRef?.current?.getFieldsValue?.(
                  true,
                ) as Record<string, unknown>),
                ...collapseForm.getFieldsValue(true),
              }
            : (
                collapseForm.getFieldsValue as (
                  ...restArgs: unknown[]
                ) => Record<string, unknown>
              )(nameList, filterFunc)) as FormInstance<
          Record<string, unknown>
        >['getFieldsValue'],
        getFieldFormatValueObject: getCollapseFieldFormatValueObject,
        getFieldsFormatValue: parentProFormContext?.getFieldsFormatValue as
          | ProFormRef<Record<string, unknown>>['getFieldsFormatValue']
          | undefined,
        getFieldFormatValue: parentProFormContext?.getFieldFormatValue,
        validateFieldsReturnFormatValue:
          parentProFormContext?.validateFieldsReturnFormatValue as
            | ProFormRef<
                Record<string, unknown>
              >['validateFieldsReturnFormatValue']
            | undefined,
      }),
      [
        collapseForm,
        getCollapseFieldFormatValueObject,
        isCollapsePath,
        parentProFormContext,
      ],
    );
    const collapseFormInstanceRef =
      useRef<ProFormRef<Record<string, unknown>>>(collapseFormProxy);
    collapseFormInstanceRef.current = collapseFormProxy;

    const collapseFieldContext = useMemo(
      () => ({
        ...parentFieldContext,
        formRef: collapseFormInstanceRef,
        setFieldValueType: (
          name: FilterNamePath,
          meta: {
            valueType?: ProFieldValueType;
            dateFormat?: string;
            convertValue?: (
              value: unknown,
              namePath: FilterNamePath,
              allValues?: Record<string, unknown>,
            ) => unknown;
            transform?: SearchTransformKeyFn;
          },
        ) => {
          const namePath = toNamePath(name);
          if (namePath.length) {
            const {
              valueType = 'text',
              dateFormat,
              convertValue,
              transform,
            } = meta;
            if (transform) {
              collapseTransformKeyRef.current = set(
                collapseTransformKeyRef.current,
                namePath,
                convertValue
                  ? (
                      value: unknown,
                      path: string[],
                      allValues: Record<string, unknown>,
                    ) => {
                      let convertedValue = value;
                      try {
                        convertedValue = convertValue(
                          value,
                          path,
                          collapseFormInstanceRef.current?.getFieldsValue?.(
                            true,
                          ) ?? allValues,
                        );
                      } catch {
                        // Form store may already hold converted component value.
                      }
                      return transform(convertedValue, path, allValues);
                    }
                  : transform,
              );
            }
            if (valueType !== 'formList') {
              collapseFieldsValueTypeRef.current = set(
                collapseFieldsValueTypeRef.current,
                namePath,
                { valueType, dateFormat },
              );
            }
          }
          parentFieldContext?.setFieldValueType?.(name, meta);
        },
      }),
      [parentFieldContext],
    );

    // 将 externalDepVersion 纳入 ProFormContext 依赖，外层字段变化时触发折叠区内的
    // ProFormDependency 立即重渲染读取最新外层值，同时不重置未确认草稿。
    const collapseProFormContext = useMemo(
      () => ({
        ...parentProFormContext,
        formRef: collapseFormInstanceRef,
        getFieldFormatValueObject: getCollapseFieldFormatValueObject,
      }),
      [
        parentProFormContext,
        getCollapseFieldFormatValueObject,
        externalDepVersion,
      ],
    );

    const initialCollapseValues = useMemo(
      () =>
        buildSeedStore(
          outerFormRef.current?.getFieldsValue(true),
          outsidePathsRef.current,
        ),
      [],
    );

    useImperativeHandle(
      ref,
      () => ({
        validateFields: () => collapseForm.validateFields(),
        getFieldEntries: () =>
          pruneDescendantPaths(getRegisteredPaths(collapseForm)).map(
            (namePath) => ({
              namePath,
              value: collapseForm.getFieldValue(namePath),
            }),
          ),
        resetToInitial: (formInitialValues, directFields, dynamicPaths) => {
          const directByKey = new Map(
            directFields.map((field) => [field.key, field]),
          );
          const registeredPaths = pruneDescendantPaths(
            getRegisteredPaths(collapseForm),
          );
          const allPaths = pruneDescendantPaths(
            mergeUniquePaths(
              directFields.map((field) => field.namePath),
              registeredPaths,
              dynamicPaths,
            ),
          );
          const resetFieldsPayload = allPaths.map((namePath) => {
            const key = getNamePathKey(namePath);
            let nextValue: unknown;
            if (hasOwnPath(formInitialValues, namePath)) {
              nextValue = get(formInitialValues, namePath);
            } else if (directByKey.has(key)) {
              nextValue = directByKey.get(key)?.initialValue;
            } else {
              nextValue = dynamicInitialValuesRef.current.get(key);
            }
            return {
              name: namePath,
              value: nextValue,
              errors: [],
              warnings: [],
              touched: false,
            };
          });
          const initialSeed = buildSeedStore(
            formInitialValues,
            outsidePathsRef.current,
          );
          // 同步提交草稿重置，让 ProFormDependency/ProFormList 完成条件卸载后再收集存活路径。
          flushSync(() => {
            collapseForm.setFieldsValue(initialSeed);
            if (resetFieldsPayload.length) {
              collapseForm.setFields(resetFieldsPayload);
            }
          });
          const stillMountedPaths = pruneDescendantPaths(
            getRegisteredPaths(collapseForm),
          );
          const entries: CollapseFieldEntry[] = stillMountedPaths.map(
            (namePath) => ({
              namePath,
              value: collapseForm.getFieldValue(namePath),
            }),
          );
          const activeDynamicPaths = stillMountedPaths.filter(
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
      const registeredPaths = pruneDescendantPaths(
        getRegisteredPaths(collapseForm),
      );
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
      const seedStore = buildSeedStore(outerStore, outsidePathsRef.current);
      collapseForm.setFieldsValue(seedStore);
      const syncPaths = pruneDescendantPaths(
        mergeUniquePaths(
          directFieldsRef.current.map((field) => field.namePath),
          dynamicNamesRef.current,
          registeredPaths,
        ),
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
      <FieldContext.Provider value={collapseFieldContext}>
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
              const isProField = isProFieldElement(child);
              const { name, fieldProps } = child.props;
              const nameKey = isProField
                ? getNamePathKey(toNamePath(name))
                : '';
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
                  {isProField
                    ? React.cloneElement(child, {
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
                      })
                    : child}
                </div>
              );
            })}
          </Form>
        </ProFormContext.Provider>
      </FieldContext.Provider>
    );
  },
);

const LightFilterContainer: React.FC<{
  items: React.ReactNode[];
  prefixCls: string;
  size?: SizeType;
  layout?: FormProps['layout'];
  dateFormatter: CommonFormProps['dateFormatter'];
  omitNil: boolean;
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
    dateFormatter,
    omitNil,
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
  const [externalDepVersion, setExternalDepVersion] = useState<number>(0);
  const [dynamicCollapseNames, setDynamicCollapseNames] = useState<
    InternalNamePath[]
  >([]);
  const dynamicCollapseKeysRef = useRef<string>('[]');
  const sessionIdRef = useRef<number>(0);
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

  const outsidePaths = useMemo<InternalNamePath[]>(
    () =>
      mergeUniquePaths(
        outsideItems
          .filter((child) => !isDependencyElement(child))
          .map((child) => toNamePath(child?.props?.name))
          .filter((namePath) => namePath.length > 0),
      ),
    [outsideItems],
  );

  const handleOuterStoreChange = useCallback(() => {
    setExternalDepVersion((prev) => prev + 1);
  }, []);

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
                  preserve={false}
                  noStyle
                />
              ))}
            {open ? (
              <OuterStoreWatcher onChange={handleOuterStoreChange} />
            ) : null}
            <FilterDropdown
              padding={24}
              open={open}
              onOpenChange={(nextOpen) => {
                sessionIdRef.current += 1;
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
                  const confirmSessionId = sessionIdRef.current;
                  try {
                    await collapseFormRef.current?.validateFields();
                  } catch {
                    return;
                  }
                  // 异步校验期间若弹层已关闭、重开或重置，放弃陈旧会话的写回与关闭动作。
                  if (sessionIdRef.current !== confirmSessionId) {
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
                  sessionIdRef.current += 1;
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
                outsidePaths={outsidePaths}
                openVersion={openVersion}
                externalDepVersion={externalDepVersion}
                lightFilterClassName={lightFilterClassName}
                hashId={hashId}
                variant={variant}
                size={size}
                layout={layout}
                placement={placement}
                dateFormatter={dateFormatter}
                omitNil={omitNil}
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
              dateFormatter={reset.dateFormatter ?? 'string'}
              omitNil={reset.omitNil ?? true}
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
