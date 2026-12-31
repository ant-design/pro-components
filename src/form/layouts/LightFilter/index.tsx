import { FilterOutlined } from '@ant-design/icons';
import { get, omit, set } from '@rc-component/util';
import type { FormItemProps, FormProps, PopoverProps } from 'antd';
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
import { useIntl } from '../../../provider';
import { FieldLabel, FilterDropdown } from '../../../utils';
import type { SizeType, TooltipPlacement } from '../../../utils/antdTypes';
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

const toNamePath = (name: FilterNamePath): (string | number)[] => {
  if (name === undefined || name === null || name === '') return [];
  return Array.isArray(name) ? name : [name];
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
  getValues: () => Record<string, unknown>;
  setValues: (nextValues: Record<string, unknown>) => void;
};

const CollapseFilterForm = React.forwardRef<
  CollapseFilterFormHandle,
  {
    collapseItems: FilterElement[];
    collapseNames: (string | number)[][];
    openVersion: number;
    lightFilterClassName: string;
    hashId: string;
    variant: 'outlined' | 'filled' | 'borderless';
    size?: SizeType;
    layout?: FormProps['layout'];
    placement?: TooltipPlacement;
    getCommittedValues: () => Record<string, unknown>;
  }
>(
  (
    {
      collapseItems,
      collapseNames,
      openVersion,
      lightFilterClassName,
      hashId,
      variant,
      size,
      layout,
      placement,
      getCommittedValues,
    },
    ref,
  ) => {
    // 折叠弹层使用独立草稿 Form 承载输入态，避免输入时直接写入外层 BaseForm 并触发即时提交；
    // 外层 FieldContext 仍继续向下透传，保留 valueType/transform 等提交元信息注册。
    const [collapseForm] = Form.useForm<Record<string, unknown>>();
    const getCommittedValuesRef = useRef(getCommittedValues);
    getCommittedValuesRef.current = getCommittedValues;
    const initialCollapseValues = useMemo(
      () => getCommittedValuesRef.current(),
      [],
    );

    useImperativeHandle(
      ref,
      () => ({
        getValues: () =>
          collapseForm.getFieldsValue(collapseNames) as Record<string, unknown>,
        setValues: (nextValues) => {
          collapseForm.setFieldsValue(nextValues);
        },
      }),
      [collapseForm, collapseNames],
    );

    // Popover 关闭时 @rc-component/trigger 的 PopupContent 会冻结子树跳过渲染，
    // 用单调递增的 openVersion 确保每次重新打开都能同步主表单已提交值、丢弃未确认草稿。
    useEffect(() => {
      collapseForm.setFieldsValue(getCommittedValuesRef.current());
    }, [openVersion, collapseForm]);

    return (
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
          const { name, fieldProps } = child.props;
          const nameKey = toNamePath(name).join('.');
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
              {React.cloneElement(child, {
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
  onValuesChange: (values: Record<string, unknown>) => void;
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

  const collapseNames = useMemo(
    () =>
      collapseItems
        .map((child) => toNamePath(child?.props?.name))
        .filter((namePath) => namePath.length > 0),
    [collapseItems],
  );

  const getCommittedCollapseValues = () =>
    (outerForm?.getFieldsValue(collapseNames) ?? {}) as Record<string, unknown>;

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
            {collapseItems.map((child) => {
              const namePath = toNamePath(child?.props?.name);
              if (!namePath.length) return null;
              return (
                <Form.Item
                  key={child.key ?? namePath.join('.')}
                  name={child.props.name}
                  initialValue={child.props.initialValue}
                  noStyle
                />
              );
            })}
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
                onConfirm: () => {
                  onValuesChange(collapseFormRef.current?.getValues() ?? {});
                  setOpen(false);
                },
                onClear: () => {
                  let resetValues: Record<string, unknown> = {};
                  collapseItems.forEach((child) => {
                    const { name, initialValue } = child.props || {};
                    const namePath = toNamePath(name);
                    if (namePath.length) {
                      const nextInitial = get(initialValues, namePath);
                      resetValues = set(
                        resetValues,
                        namePath,
                        nextInitial !== undefined ? nextInitial : initialValue,
                      );
                    }
                  });
                  collapseFormRef.current?.setValues(resetValues);
                  onValuesChange(resetValues);
                },
              }}
            >
              <CollapseFilterForm
                ref={collapseFormRef}
                collapseItems={collapseItems}
                collapseNames={collapseNames}
                openVersion={openVersion}
                lightFilterClassName={lightFilterClassName}
                hashId={hashId}
                variant={variant}
                size={size}
                layout={layout}
                placement={placement}
                getCommittedValues={getCommittedCollapseValues}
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
              onValuesChange={(newValues: Record<string, unknown>) => {
                formRef.current?.setFieldsValue(
                  newValues as Parameters<
                    ProFormInstance<T>['setFieldsValue']
                  >[0],
                );
                const newAllValues =
                  (formRef.current?.getFieldsValue?.() as Record<
                    string,
                    unknown
                  >) || {
                    ...values,
                    ...newValues,
                  };
                setValues(newAllValues);
                formRef.current?.submit();
                if (onValuesChange) {
                  onValuesChange(newValues as Partial<T>, newAllValues as T);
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
