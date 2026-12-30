import { FilterOutlined } from '@ant-design/icons';
import { omit } from '@rc-component/util';
import type { FormProps, PopoverProps } from 'antd';
import { ConfigProvider } from 'antd';
import { clsx } from 'clsx';
import React, {
  useContext,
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

type FilterElement = React.ReactElement<{
  variant?: string;
  secondary?: boolean;
  name: string;
  valuePropName?: string;
  label?: React.ReactNode;
  fieldProps?: Record<string, unknown>;
  proFieldProps?: Record<string, unknown>;
  formItemProps?: object;
  children?: React.ReactNode;
}>;
const LightFilterContainer: React.FC<{
  items: React.ReactNode[];
  prefixCls: string;
  size?: SizeType;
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
  const lightFilterClassName = `${prefixCls}-light-filter`;
  const { wrapSSR, hashId } = useStyle(lightFilterClassName);

  const [open, setOpen] = useState<boolean>(false);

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

  const pickCollapseValues = (source: Record<string, unknown>) => {
    const picked: Record<string, unknown> = {};
    collapseItems.forEach((child) => {
      const { name } = child.props || {};
      if (name && Object.prototype.hasOwnProperty.call(source, name)) {
        picked[name] = source[name];
      }
    });
    return picked;
  };

  const [moreValues, setMoreValues] = useState<Record<string, unknown>>(() =>
    pickCollapseValues(values),
  );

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
            <FilterDropdown
              padding={24}
              open={open}
              onOpenChange={(changeOpen) => {
                if (changeOpen) {
                  setMoreValues(pickCollapseValues(values));
                }
                setOpen(changeOpen);
              }}
              placement={placement}
              popoverProps={popoverProps}
              label={collapseLabelNode}
              footerRender={footerRender}
              footer={{
                clearText: intl.getMessage('tableForm.reset', '重置'),
                onConfirm: () => {
                  onValuesChange(pickCollapseValues(moreValues));
                  setOpen(false);
                },
                onClear: () => {
                  const resetValues = {} as Record<string, unknown>;
                  collapseItems.forEach((child) => {
                    const { name } = child.props;
                    resetValues[name] = initialValues?.[name];
                  });
                  setMoreValues((currentValues) => ({
                    ...currentValues,
                    ...resetValues,
                  }));
                  onValuesChange(resetValues);
                },
              }}
            >
              {collapseItems.map((child, index) => {
                const { key } = child;
                const { name, fieldProps } = child.props;
                const newFieldProps: Record<string, unknown> = {
                  ...fieldProps,
                  onChange: (e: unknown) => {
                    const nextValue = (e as { target?: { value: unknown } })
                      ?.target
                      ? (e as { target: { value: unknown } }).target.value
                      : e;
                    setMoreValues((prev) => ({
                      ...prev,
                      [name]: nextValue,
                    }));
                    (
                      fieldProps?.onChange as
                        ((...args: unknown[]) => void) | undefined
                    )?.(e);
                    return false;
                  },
                };
                if (Object.prototype.hasOwnProperty.call(moreValues, name)) {
                  newFieldProps[child.props.valuePropName || 'value'] =
                    moreValues[name];
                }
                const newPlacement = fieldProps?.placement
                  ? fieldProps?.placement
                  : placement;
                const collapseVariant =
                  fieldProps?.variant ??
                  (variant === 'borderless' ? undefined : variant);
                return (
                  <div
                    className={clsx(`${lightFilterClassName}-line`, hashId)}
                    key={key ?? name ?? index}
                  >
                    {React.cloneElement(child, {
                      // 折叠进「更多筛选」弹层的字段助手直接渲染常规表单项，
                      // 不再套第二层 LightWrapper 弹层，避免双层弹窗与值同步错位。
                      proFieldProps: {
                        ...child.props.proFieldProps,
                        light: false,
                      },
                      fieldProps: {
                        ...newFieldProps,
                        placement: newPlacement,
                        ...(collapseVariant !== undefined
                          ? { variant: collapseVariant }
                          : {}),
                      },
                    })}
                  </div>
                );
              })}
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
              variant={mergedVariant}
              collapse={collapse}
              collapseLabel={collapseLabel}
              placement={placement}
              popoverProps={popoverProps}
              values={values || {}}
              initialValues={initialValues}
              footerRender={footerRender}
              onValuesChange={(newValues: Record<string, unknown>) => {
                const newAllValues = {
                  ...values,
                  ...newValues,
                };
                setValues(newAllValues);
                formRef.current?.setFieldsValue(
                  newAllValues as Parameters<
                    ProFormInstance<T>['setFieldsValue']
                  >[0],
                );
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
