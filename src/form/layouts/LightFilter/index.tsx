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
import type { FieldContextProps } from '../../FieldContext';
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
  const parents: {
    obj: Record<string | number, unknown>;
    key: string | number;
  }[] = [];
  let current: unknown = target;
  for (let i = 0; i < namePath.length - 1; i += 1) {
    if (!current || typeof current !== 'object') return;
    const key = namePath[i];
    parents.push({ obj: current as Record<string | number, unknown>, key });
    current = (current as Record<string | number, unknown>)[key];
  }
  if (current && typeof current === 'object') {
    delete (current as Record<string | number, unknown>)[
      namePath[namePath.length - 1]
    ];
    for (let i = parents.length - 1; i >= 0; i -= 1) {
      const { obj, key } = parents[i];
      const child = obj[key];
      if (isPlainStoreObject(child) && Object.keys(child).length === 0) {
        delete obj[key];
      } else {
        break;
      }
    }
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
 * 将草稿表单中尚未完成 componentDidMount 注册的新建字段初值（由 rc-form constructor
 * 的 initEntityValue 写入）补齐到合并 store 中，且绝不覆盖外显字段的已有值。
 */
const overlayUnregisteredDraftLeaves = (
  merged: Record<string, unknown>,
  outerBase: unknown,
  draftSource: unknown,
  outsidePaths: InternalNamePath[],
  prunedCollapsePaths: InternalNamePath[],
  prefix: InternalNamePath = [],
): Record<string, unknown> => {
  let result = merged;
  const walk = (val: unknown, currentPath: InternalNamePath) => {
    if (
      currentPath.length > 0 &&
      outsidePaths.some((outside) =>
        isSameOrDescendantPath(currentPath, outside),
      )
    ) {
      return;
    }
    if (isPlainStoreObject(val)) {
      Object.keys(val).forEach((key) => {
        walk(val[key], [...currentPath, key]);
      });
      return;
    }
    if (
      Array.isArray(val) &&
      outsidePaths.some((outside) =>
        isStrictDescendantPath(outside, currentPath),
      )
    ) {
      val.forEach((item, index) => {
        if (Object.prototype.hasOwnProperty.call(val, index)) {
          walk(item, [...currentPath, index]);
        }
      });
      return;
    }
    if (!currentPath.length) return;
    if (
      prunedCollapsePaths.some(
        (registered) =>
          isSameOrDescendantPath(currentPath, registered) ||
          isStrictDescendantPath(registered, currentPath),
      )
    ) {
      return;
    }
    if (!hasOwnPath(outerBase, currentPath) && val !== undefined) {
      result = set(result, currentPath, cloneStoreValue(val));
    }
  };
  walk(draftSource, prefix);
  return result;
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
  getRegisteredPathsSignature: () => string;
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
    mergedFieldsValueTypeRef: React.MutableRefObject<
      Record<
        string,
        { valueType?: ProFieldValueType; dateFormat?: string } | unknown
      >
    >;
    mergedTransformKeyRef: React.MutableRefObject<
      Record<string, SearchTransformKeyFn | unknown>
    >;
    getMergedRawValuesRef: React.MutableRefObject<
      () => Record<string, unknown> | undefined
    >;
    onDraftChange: () => void;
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
      mergedFieldsValueTypeRef,
      mergedTransformKeyRef,
      getMergedRawValuesRef,
      onDraftChange,
    },
    ref,
  ) => {
    // 折叠弹层使用独立草稿 Form 承载输入态，避免输入时直接写入外层 BaseForm 并触发即时提交；
    // 通过拦截 FieldContext 与 ProFormContext，保留 valueType/transform/ProFormList/ProFormDependency 语义。
    const [collapseForm] = Form.useForm<Record<string, unknown>>();
    const parentProFormContext = useContext(ProFormContext);
    const parentProFormContextRef = useRef(parentProFormContext);
    parentProFormContextRef.current = parentProFormContext;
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

    const formatMergedValues = useCallback(
      (
        rawValues: Record<string, unknown>,
        paramsOmitNil: boolean,
        transformNil?: boolean,
      ): Record<string, unknown> =>
        transformKeySubmitValue(
          conversionMomentValue(
            rawValues,
            dateFormatter ?? 'string',
            mergedFieldsValueTypeRef.current as Parameters<
              typeof conversionMomentValue
            >[2],
            paramsOmitNil,
            undefined,
            mergedTransformKeyRef.current as Parameters<
              typeof conversionMomentValue
            >[5],
          ),
          mergedTransformKeyRef.current as Parameters<
            typeof transformKeySubmitValue
          >[1],
          paramsOmitNil,
          transformNil,
        ) as Record<string, unknown>,
      [dateFormatter, mergedFieldsValueTypeRef, mergedTransformKeyRef],
    );

    const getPrunedCollapsePaths = useCallback(
      () => pruneDescendantPaths(getRegisteredPaths(collapseForm)),
      [collapseForm],
    );

    const isCollapsePath = useCallback(
      (targetPath: InternalNamePath): boolean =>
        targetPath.length > 0 &&
        getPrunedCollapsePaths().some((registered) =>
          isSameOrDescendantPath(targetPath, registered),
        ),
      [getPrunedCollapsePaths],
    );

    const hasCollapseDescendant = useCallback(
      (ancestorPath: InternalNamePath): boolean =>
        ancestorPath.length > 0 &&
        mergeUniquePaths(
          getPrunedCollapsePaths(),
          dynamicNamesRef.current,
        ).some((candidate) => isStrictDescendantPath(candidate, ancestorPath)),
      [getPrunedCollapsePaths],
    );

    const getEffectiveOutsidePaths = useCallback((): InternalNamePath[] => {
      const outerInstance =
        outerFormRef.current ?? parentProFormContext?.formRef?.current;
      if (!outerInstance) {
        return outsidePathsRef.current;
      }
      const collapseOwnedPaths = mergeUniquePaths(
        directFieldsRef.current.map((field) => field.namePath),
        dynamicNamesRef.current,
        getPrunedCollapsePaths(),
      );
      const dynamicOutsidePaths = getRegisteredPaths(outerInstance).filter(
        (outerPath) =>
          !collapseOwnedPaths.some(
            (collapsePath) =>
              isSameOrDescendantPath(outerPath, collapsePath) ||
              isStrictDescendantPath(collapsePath, outerPath),
          ),
      );
      return mergeUniquePaths(outsidePathsRef.current, dynamicOutsidePaths);
    }, [getPrunedCollapsePaths, parentProFormContext]);

    /**
     * 按叶子路径将折叠表单草稿叠加到外层值之上，保留同对象/同数组的外显兄弟字段，
     * 并移除外层已确认但当前在草稿中已卸载的动态折叠占位路径。
     */
    const buildMergedStore = useCallback(
      (allData?: true): Record<string, unknown> => {
        const outerBase = allData
          ? parentProFormContext?.formRef?.current?.getFieldsValue?.(true)
          : parentProFormContext?.formRef?.current?.getFieldsValue?.();
        let merged = isPlainStoreObject(outerBase)
          ? (cloneStoreValue(outerBase) as Record<string, unknown>)
          : {};
        const prunedCollapsePaths = getPrunedCollapsePaths();
        dynamicNamesRef.current.forEach((placeholderPath) => {
          const covered = prunedCollapsePaths.some(
            (activePath) =>
              isSameOrDescendantPath(placeholderPath, activePath) ||
              isStrictDescendantPath(activePath, placeholderPath),
          );
          if (!covered) {
            deletePathInClone(merged, placeholderPath);
          }
        });
        if (allData) {
          merged = overlayUnregisteredDraftLeaves(
            merged,
            outerBase,
            collapseForm.getFieldsValue(true),
            getEffectiveOutsidePaths(),
            prunedCollapsePaths,
          );
        }
        prunedCollapsePaths.forEach((namePath) => {
          merged = set(merged, namePath, collapseForm.getFieldValue(namePath));
        });
        return merged;
      },
      [
        collapseForm,
        getEffectiveOutsidePaths,
        getPrunedCollapsePaths,
        parentProFormContext,
      ],
    );
    const buildMergedStoreRef = useRef(buildMergedStore);
    buildMergedStoreRef.current = buildMergedStore;

    // 桥接草稿与外层表单的 registerWatch 订阅通知，使 Form.useWatch 在草稿或外层
    // 任一方更新时均收到合并后的最新值，同时保留原始草稿写入与校验隔离。
    const getMergedInternalHooks = useCallback(
      (key: string) => {
        type WatchCallback = (
          values: Record<string, unknown>,
          allValues: Record<string, unknown>,
          namePathList?: InternalNamePath[],
        ) => void;
        type InternalHooks = {
          registerWatch?: (callback: WatchCallback) => () => void;
        };
        type FormWithInternalHooks = {
          getInternalHooks?: (mark: string) => InternalHooks | null;
        };
        const rawHooks = (
          collapseForm as unknown as FormWithInternalHooks
        ).getInternalHooks?.(key);
        if (!rawHooks || typeof rawHooks.registerWatch !== 'function') {
          return rawHooks;
        }
        return {
          ...rawHooks,
          registerWatch: (callback: WatchCallback) => {
            const notifyMerged: WatchCallback = (
              _values,
              _allValues,
              namePathList,
            ) => {
              callback(
                buildMergedStoreRef.current(undefined),
                buildMergedStoreRef.current(true),
                namePathList,
              );
            };
            const cancelDraft = rawHooks.registerWatch!(notifyMerged);
            const outerHooks = (
              (outerFormRef.current ??
                parentProFormContextRef.current?.formRef
                  ?.current) as unknown as FormWithInternalHooks | undefined
            )?.getInternalHooks?.(key);
            const cancelOuter =
              typeof outerHooks?.registerWatch === 'function'
                ? outerHooks.registerWatch(notifyMerged)
                : undefined;
            return () => {
              cancelDraft?.();
              cancelOuter?.();
            };
          },
        };
      },
      [collapseForm],
    );

    const getCollapseFieldsFormatValue = useCallback(
      (
        allData?: true,
        omitNilParam?: boolean,
        transformNil?: boolean,
      ): Record<string, unknown> =>
        formatMergedValues(
          buildMergedStore(allData),
          omitNilParam !== undefined ? omitNilParam : omitNil,
          transformNil,
        ),
      [buildMergedStore, formatMergedValues, omitNil],
    );

    const getCollapseFieldFormatValueObject = useCallback(
      (
        paramsNameList?: FilterNamePath,
        omitNilParam?: boolean,
        transformNil?: boolean,
      ): Record<string, unknown> => {
        const namePath = toNamePath(paramsNameList);
        const resolvedOmitNil =
          omitNilParam !== undefined ? omitNilParam : omitNil;
        if (!namePath.length) {
          return getCollapseFieldsFormatValue(
            undefined,
            omitNilParam,
            transformNil,
          );
        }
        if (isCollapsePath(namePath)) {
          const value = collapseForm.getFieldValue(namePath);
          return formatMergedValues(
            set({}, namePath, value),
            resolvedOmitNil,
            transformNil,
          );
        }
        if (hasCollapseDescendant(namePath)) {
          const value = get(buildMergedStore(true), namePath);
          return formatMergedValues(
            set({}, namePath, value),
            resolvedOmitNil,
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
        buildMergedStore,
        collapseForm,
        formatMergedValues,
        getCollapseFieldsFormatValue,
        hasCollapseDescendant,
        isCollapsePath,
        omitNil,
        parentProFormContext,
      ],
    );

    const getCollapseFieldFormatValue = useCallback(
      (paramsNameList?: FilterNamePath, omitNilParam?: boolean): unknown => {
        const namePath = toNamePath(paramsNameList);
        if (isCollapsePath(namePath) || hasCollapseDescendant(namePath)) {
          const transformed = getCollapseFieldFormatValueObject(
            namePath,
            omitNilParam,
          );
          const result = get(transformed, namePath);
          const parentValue =
            namePath.length > 1
              ? get(transformed, namePath.slice(0, -1))
              : undefined;
          if (
            !Array.isArray(parentValue) &&
            isPlainStoreObject(result) &&
            !React.isValidElement(result)
          ) {
            return Object.values(result)[0];
          }
          return result;
        }
        return (
          parentProFormContext?.getFieldFormatValue as
            | ((nameList?: FilterNamePath, omitNil?: boolean) => unknown)
            | undefined
        )?.(paramsNameList, omitNilParam);
      },
      [
        getCollapseFieldFormatValueObject,
        hasCollapseDescendant,
        isCollapsePath,
        parentProFormContext,
      ],
    );

    // 折叠区里的 ProFormList 行操作（如复制）读取 formRef.current.getFieldValue 时，
    // 优先命中草稿表单实时值，非折叠路径继续回退到外层表单实例。
    const collapseFormProxy = useMemo<ProFormRef<Record<string, unknown>>>(
      () =>
        ({
          ...collapseForm,
          getInternalHooks: getMergedInternalHooks,
          getFieldValue: (name: FilterNamePath) => {
            const namePath = toNamePath(name);
            if (isCollapsePath(namePath)) {
              return collapseForm.getFieldValue(namePath);
            }
            if (hasCollapseDescendant(namePath)) {
              return get(buildMergedStore(true), namePath);
            }
            const outerStore =
              parentProFormContext?.formRef?.current?.getFieldsValue?.(true);
            if (hasOwnPath(outerStore, namePath)) {
              return get(outerStore, namePath);
            }
            if (
              namePath.length &&
              !getEffectiveOutsidePaths().some((outside) =>
                isSameOrDescendantPath(namePath, outside),
              )
            ) {
              return collapseForm.getFieldValue(namePath);
            }
            return parentProFormContext?.formRef?.current?.getFieldValue?.(
              name,
            );
          },
          getFieldsValue: ((nameList?: unknown, filterFunc?: unknown) => {
            const hasFilter =
              typeof filterFunc === 'function' ||
              (nameList !== null &&
                typeof nameList === 'object' &&
                !Array.isArray(nameList));
            if (!hasFilter) {
              if (nameList === true || nameList === undefined) {
                return buildMergedStore(nameList as true | undefined);
              }
              if (Array.isArray(nameList)) {
                const merged = buildMergedStore(true);
                let picked: Record<string, unknown> = {};
                nameList.forEach((item) => {
                  const path = toNamePath(item as FilterNamePath);
                  if (path.length) {
                    picked = set(picked, path, get(merged, path));
                  }
                });
                return picked;
              }
            }
            const outerFiltered = (
              parentProFormContext?.formRef?.current?.getFieldsValue as
                | ((...restArgs: unknown[]) => Record<string, unknown>)
                | undefined
            )?.(nameList, filterFunc);
            const collapseFiltered = (
              collapseForm.getFieldsValue as (
                ...restArgs: unknown[]
              ) => Record<string, unknown>
            )(nameList, filterFunc);
            let merged = isPlainStoreObject(outerFiltered)
              ? (cloneStoreValue(outerFiltered) as Record<string, unknown>)
              : {};
            const prunedCollapsePaths = getPrunedCollapsePaths();
            mergeUniquePaths(
              prunedCollapsePaths,
              directFieldsRef.current.map((field) => field.namePath),
              dynamicNamesRef.current,
            ).forEach((path) => {
              deletePathInClone(merged, path);
            });
            prunedCollapsePaths.forEach((path) => {
              if (hasOwnPath(collapseFiltered, path)) {
                merged = set(merged, path, get(collapseFiltered, path));
              }
            });
            return merged;
          }) as FormInstance<Record<string, unknown>>['getFieldsValue'],
          getFieldFormatValueObject: getCollapseFieldFormatValueObject,
          getFieldsFormatValue: getCollapseFieldsFormatValue,
          getFieldFormatValue: getCollapseFieldFormatValue as ProFormRef<
            Record<string, unknown>
          >['getFieldFormatValue'],
          validateFieldsReturnFormatValue:
            parentProFormContext?.validateFieldsReturnFormatValue as
              | ProFormRef<
                  Record<string, unknown>
                >['validateFieldsReturnFormatValue']
              | undefined,
        }) as ProFormRef<Record<string, unknown>>,
      [
        buildMergedStore,
        collapseForm,
        getCollapseFieldFormatValue,
        getCollapseFieldFormatValueObject,
        getCollapseFieldsFormatValue,
        getEffectiveOutsidePaths,
        getMergedInternalHooks,
        getPrunedCollapsePaths,
        hasCollapseDescendant,
        isCollapsePath,
        parentProFormContext,
      ],
    );
    const collapseFormInstanceRef =
      useRef<ProFormRef<Record<string, unknown>>>(collapseFormProxy);
    collapseFormInstanceRef.current = collapseFormProxy;
    getMergedRawValuesRef.current = () =>
      collapseFormInstanceRef.current?.getFieldsValue?.(true);

    // 传入 <Form form={draftFormInstance}> 的稳定实例：保留原始 collapseForm 的内部 store
    // 与写隔离，同时把 getFieldValue/getFieldsValue 与 registerWatch 路由到合并代理，使
    // 函数式 rules、Form.useWatch、Form.useFormInstance 与 Field 回调都能读到外显与草稿合并值。
    const draftFormInstance = useMemo<FormInstance<Record<string, unknown>>>(
      () =>
        ({
          ...collapseForm,
          getInternalHooks: getMergedInternalHooks,
          getFieldValue: (name: FilterNamePath) =>
            collapseFormInstanceRef.current.getFieldValue(name),
          getFieldsValue: ((...args: unknown[]) =>
            (
              collapseFormInstanceRef.current.getFieldsValue as (
                ...restArgs: unknown[]
              ) => Record<string, unknown>
            )(...args)) as FormInstance<
            Record<string, unknown>
          >['getFieldsValue'],
        }) as FormInstance<Record<string, unknown>>,
      [collapseForm, getMergedInternalHooks],
    );

    useEffect(() => {
      return () => {
        getMergedRawValuesRef.current = () =>
          outerFormRef.current?.getFieldsValue(true);
      };
    }, [getMergedRawValuesRef]);

    const collapseFieldContext = useMemo(
      () => ({
        ...parentFieldContext,
        formRef: collapseFormInstanceRef,
      }),
      [parentFieldContext],
    );

    // 将 externalDepVersion 纳入 ProFormContext 依赖，外层字段变化时触发折叠区内的
    // ProFormDependency 立即重渲染读取最新外层值，同时不重置未确认草稿。
    const collapseProFormContext = useMemo(
      () => ({
        ...parentProFormContext,
        formRef: collapseFormInstanceRef,
        getFieldValue: collapseFormProxy.getFieldValue,
        getFieldsValue: collapseFormProxy.getFieldsValue,
        getFieldFormatValueObject: getCollapseFieldFormatValueObject,
        getFieldsFormatValue: getCollapseFieldsFormatValue,
        getFieldFormatValue: getCollapseFieldFormatValue,
      }),
      [
        parentProFormContext,
        collapseFormProxy,
        getCollapseFieldFormatValueObject,
        getCollapseFieldsFormatValue,
        getCollapseFieldFormatValue,
        externalDepVersion,
      ],
    );

    const initialCollapseValues = useMemo(
      () =>
        buildSeedStore(
          outerFormRef.current?.getFieldsValue(true),
          getEffectiveOutsidePaths(),
        ),
      [],
    );

    useImperativeHandle(
      ref,
      () => ({
        validateFields: () => collapseForm.validateFields(),
        getRegisteredPathsSignature: () =>
          JSON.stringify(
            getRegisteredPaths(collapseForm).map(getNamePathKey).sort(),
          ),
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
            getEffectiveOutsidePaths(),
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
      const seedStore = buildSeedStore(outerStore, getEffectiveOutsidePaths());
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
            form={draftFormInstance}
            size={size}
            layout={layout}
            variant={variant === 'borderless' ? undefined : variant}
            initialValues={initialCollapseValues}
            onValuesChange={onDraftChange}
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
  const parentFieldContext = useContext(FieldContext);
  const lightFilterClassName = `${prefixCls}-light-filter`;
  const { wrapSSR, hashId } = useStyle(lightFilterClassName);

  const mergedFieldsValueTypeRef = useRef<
    Record<
      string,
      { valueType?: ProFieldValueType; dateFormat?: string } | unknown
    >
  >({});
  const mergedTransformKeyRef = useRef<
    Record<string, SearchTransformKeyFn | unknown>
  >({});
  const getMergedRawValuesRef = useRef<
    () => Record<string, unknown> | undefined
  >(() => outerForm?.getFieldsValue(true));

  const recordFieldValueType = useCallback<
    NonNullable<FieldContextProps['setFieldValueType']>
  >(
    (name, meta) => {
      const namePath = toNamePath(name);
      if (namePath.length) {
        const {
          valueType = 'text',
          dateFormat,
          convertValue,
          transform,
        } = meta;
        if (transform) {
          mergedTransformKeyRef.current = set(
            mergedTransformKeyRef.current,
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
                      getMergedRawValuesRef.current?.() ?? allValues,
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
          mergedFieldsValueTypeRef.current = set(
            mergedFieldsValueTypeRef.current,
            namePath,
            { valueType, dateFormat },
          );
        }
      }
      parentFieldContext?.setFieldValueType?.(name, meta);
    },
    [parentFieldContext],
  );

  const containerFieldContext = useMemo(
    () => ({
      ...parentFieldContext,
      setFieldValueType: recordFieldValueType,
    }),
    [parentFieldContext, recordFieldValueType],
  );

  const [open, setOpen] = useState<boolean>(false);
  const [openVersion, setOpenVersion] = useState<number>(0);
  const [externalDepVersion, setExternalDepVersion] = useState<number>(0);
  const [dynamicCollapseNames, setDynamicCollapseNames] = useState<
    InternalNamePath[]
  >([]);
  const dynamicCollapseKeysRef = useRef<string>('[]');
  const sessionIdRef = useRef<number>(0);
  const draftVersionRef = useRef<number>(0);
  const externalDepVersionRef = useRef<number>(0);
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
    externalDepVersionRef.current += 1;
    setExternalDepVersion((prev) => prev + 1);
  }, []);

  const handleDraftChange = useCallback(() => {
    draftVersionRef.current += 1;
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
    <FieldContext.Provider value={containerFieldContext}>
      <div
        className={clsx(
          lightFilterClassName,
          hashId,
          `${lightFilterClassName}-${size}`,
          {
            [`${lightFilterClassName}-effective`]: Object.keys(values).some(
              (key) =>
                Array.isArray(values[key])
                  ? values[key].length > 0
                  : values[key],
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
                    const confirmDraftVersion = draftVersionRef.current;
                    const confirmExternalDepVersion =
                      externalDepVersionRef.current;
                    const confirmPathsSignature =
                      collapseFormRef.current?.getRegisteredPathsSignature() ??
                      '[]';
                    try {
                      await collapseFormRef.current?.validateFields();
                    } catch {
                      return;
                    }
                    // 异步校验期间若弹层已关闭、重开、重置、发生草稿编辑、外层依赖更新，
                    // 或折叠区注册字段集合发生变化，放弃本次陈旧确认，避免写回未经校验的字段。
                    if (
                      sessionIdRef.current !== confirmSessionId ||
                      draftVersionRef.current !== confirmDraftVersion ||
                      externalDepVersionRef.current !==
                        confirmExternalDepVersion ||
                      (collapseFormRef.current?.getRegisteredPathsSignature() ??
                        '[]') !== confirmPathsSignature
                    ) {
                      return;
                    }
                    sessionIdRef.current += 1;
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
                  mergedFieldsValueTypeRef={mergedFieldsValueTypeRef}
                  mergedTransformKeyRef={mergedTransformKeyRef}
                  getMergedRawValuesRef={getMergedRawValuesRef}
                  onDraftChange={handleDraftChange}
                />
              </FilterDropdown>
            </div>
          ) : null}
        </div>
      </div>
    </FieldContext.Provider>,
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
