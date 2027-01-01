import { CheckOutlined } from '@ant-design/icons';
import type { ConfigProviderProps, InputRef } from 'antd';
import { Button, Checkbox, ConfigProvider, Input } from 'antd';
import { clsx } from 'clsx';
import React, { useContext, useMemo } from 'react';
import type { IntlType } from '../../../provider';
import type { RejectedEmptySides } from './builtinRange';
import {
  BuiltinRangeFields,
  hasRangeShowTime,
  isBuiltinRangeType,
} from './builtinRange';
import type { EditKind, FieldMeta } from './utils';
import { getFieldOptions, getFieldProps, getValueByPath } from './utils';

export type PanelState = { mode: 'add' } | { mode: 'edit'; key: string } | null;

export type FilterPanelContentProps = {
  panel: PanelState;
  panelId: string;
  innerPopupClassName: string;
  compactFilterClassName: string;
  hashId: string;
  intl: IntlType;
  antdLocale?: ConfigProviderProps['locale'];
  interactiveDisabled: boolean;
  inactiveFields: FieldMeta[];
  editingField?: FieldMeta;
  editingKind?: EditKind;
  values: Record<string, unknown>;
  checkedValues: unknown[];
  setCheckedValues: React.Dispatch<React.SetStateAction<unknown[]>>;
  textEditValue: string;
  setTextEditValue: React.Dispatch<React.SetStateAction<string>>;
  textEditInputRef: React.RefObject<InputRef>;
  rangeDraft: [unknown, unknown];
  rangeDraftRef: React.MutableRefObject<[unknown, unknown]>;
  updateRangeDraft: (next: [unknown, unknown]) => void;
  /** 每次打开内置范围编辑器递增，用于按编辑会话重新挂载 */
  rangeEditSession: number;
  isFieldLocked: (field: FieldMeta) => boolean;
  stripInitialValue: (
    field: FieldMeta,
    extraProps: Record<string, unknown>,
  ) => Record<string, unknown>;
  onAddField: (field: FieldMeta) => void;
  onWriteValue: (field: FieldMeta, value: unknown) => void;
  onClosePanel: (reason: 'confirm' | 'cancel' | 'dismiss') => void;
  onConfirmMultiple: (field: FieldMeta) => void;
  onCommitTextEdit: (field: FieldMeta) => void;
  onConfirmRange: (field: FieldMeta) => void;
  /** 最近一次确认被拒绝的范围端点，用于标红与提示 */
  rejectedEmptySides?: RejectedEmptySides | null;
  onConfirmEditor: (field: FieldMeta) => void;
};

type SemanticClassNamesRecord = Record<string, unknown>;

const mergePopupRootClassNames = <T,>(
  existing: T,
  marker: string,
  nestedPopup: boolean,
): T => {
  const apply = (base?: SemanticClassNamesRecord): SemanticClassNamesRecord => {
    if (!nestedPopup) {
      return {
        ...base,
        root: clsx(base?.root as string | undefined, marker),
      };
    }
    const existingPopup = base?.popup;
    if (typeof existingPopup === 'string') {
      return {
        ...base,
        popup: { root: clsx(existingPopup, marker) },
      };
    }
    const popupObj =
      existingPopup && typeof existingPopup === 'object'
        ? (existingPopup as SemanticClassNamesRecord)
        : undefined;
    return {
      ...base,
      popup: {
        ...popupObj,
        root: clsx(popupObj?.root as string | undefined, marker),
      },
    };
  };
  if (typeof existing === 'function') {
    return ((info: unknown) =>
      apply(
        (existing as (arg: unknown) => SemanticClassNamesRecord | undefined)(
          info,
        ),
      )) as T;
  }
  return apply(existing as SemanticClassNamesRecord | undefined) as T;
};

export const FilterPanelContent: React.FC<FilterPanelContentProps> = ({
  panel,
  panelId,
  innerPopupClassName,
  compactFilterClassName,
  hashId,
  intl,
  antdLocale,
  interactiveDisabled,
  inactiveFields,
  editingField,
  editingKind,
  values,
  checkedValues,
  setCheckedValues,
  textEditValue,
  setTextEditValue,
  textEditInputRef,
  rangeDraft,
  rangeDraftRef,
  updateRangeDraft,
  rangeEditSession,
  isFieldLocked,
  stripInitialValue,
  onAddField,
  onWriteValue,
  onClosePanel,
  onConfirmMultiple,
  onCommitTextEdit,
  onConfirmRange,
  rejectedEmptySides,
  onConfirmEditor,
}) => {
  const parentConfigContext = useContext(ConfigProvider.ConfigContext);
  // 给面板内嵌的 antd 弹层类控件统一追加当前面板作用域类名，
  // 精准区分“属于本面板的内层下拉”与页面上其他无关弹层（如外部 DatePicker）。
  const innerConfigContext = useMemo(
    () => ({
      ...parentConfigContext,
      datePicker: {
        ...parentConfigContext.datePicker,
        classNames: mergePopupRootClassNames(
          parentConfigContext.datePicker?.classNames,
          innerPopupClassName,
          true,
        ),
      },
      timePicker: {
        ...parentConfigContext.timePicker,
        classNames: mergePopupRootClassNames(
          parentConfigContext.timePicker?.classNames,
          innerPopupClassName,
          true,
        ),
      },
      select: {
        ...parentConfigContext.select,
        classNames: mergePopupRootClassNames(
          parentConfigContext.select?.classNames,
          innerPopupClassName,
          true,
        ),
      },
      cascader: {
        ...parentConfigContext.cascader,
        classNames: mergePopupRootClassNames(
          parentConfigContext.cascader?.classNames,
          innerPopupClassName,
          true,
        ),
      },
      treeSelect: {
        ...parentConfigContext.treeSelect,
        classNames: mergePopupRootClassNames(
          parentConfigContext.treeSelect?.classNames,
          innerPopupClassName,
          true,
        ),
      },
      colorPicker: {
        ...parentConfigContext.colorPicker,
        classNames: mergePopupRootClassNames(
          parentConfigContext.colorPicker?.classNames,
          innerPopupClassName,
          true,
        ),
      },
      dropdown: {
        ...parentConfigContext.dropdown,
        classNames: mergePopupRootClassNames(
          parentConfigContext.dropdown?.classNames,
          innerPopupClassName,
          false,
        ),
      },
      popover: {
        ...parentConfigContext.popover,
        classNames: mergePopupRootClassNames(
          parentConfigContext.popover?.classNames,
          innerPopupClassName,
          false,
        ),
      },
      popconfirm: {
        ...parentConfigContext.popconfirm,
        classNames: mergePopupRootClassNames(
          parentConfigContext.popconfirm?.classNames,
          innerPopupClassName,
          false,
        ),
      },
    }),
    [parentConfigContext, innerPopupClassName],
  );

  if (!panel) return null;

  const renderPanelFooter = (onConfirm: () => void) => (
    <div className={clsx(`${compactFilterClassName}-panel-footer`, hashId)}>
      <Button
        size="small"
        disabled={interactiveDisabled}
        onClick={() => onClosePanel('cancel')}
        data-testid="compact-filter-cancel"
      >
        {intl.getMessage('form.compactFilter.cancel', '取消')}
      </Button>
      <Button
        size="small"
        type="primary"
        disabled={interactiveDisabled}
        onClick={onConfirm}
        data-testid="compact-filter-confirm"
      >
        {intl.getMessage('form.compactFilter.confirm', '确定')}
      </Button>
    </div>
  );

  if (panel.mode === 'add') {
    return (
      <div
        id={panelId}
        className={clsx(`${compactFilterClassName}-menu`, hashId)}
        data-testid="compact-filter-add-panel"
        onClick={(event) => event.stopPropagation()}
      >
        {inactiveFields.length === 0 ? (
          <div
            className={clsx(`${compactFilterClassName}-menu-empty`, hashId)}
            data-testid="compact-filter-no-more"
          >
            {intl.getMessage('form.compactFilter.noMore', '没有更多筛选条件了')}
          </div>
        ) : null}
        {inactiveFields.map((field) => (
          <button
            key={field.key}
            type="button"
            disabled={isFieldLocked(field)}
            className={clsx(`${compactFilterClassName}-menu-item`, hashId)}
            onClick={() => onAddField(field)}
            data-testid={`compact-filter-add-${field.key}`}
          >
            <span
              className={clsx(
                `${compactFilterClassName}-menu-item-label`,
                hashId,
              )}
            >
              {field.label}
            </span>
          </button>
        ))}
      </div>
    );
  }

  const field = editingField;
  if (!field) return null;
  const kind = editingKind;
  const options = getFieldOptions(field.element) ?? [];
  const current = getValueByPath(values, field.namePath);

  if (kind === 'single') {
    return (
      <div
        id={panelId}
        className={clsx(`${compactFilterClassName}-menu`, hashId)}
        data-testid="compact-filter-panel"
        onClick={(event) => event.stopPropagation()}
      >
        {options.map((option) => {
          const selected = option.value === current;
          return (
            <button
              key={String(option.value)}
              type="button"
              disabled={interactiveDisabled || option.disabled}
              className={clsx(`${compactFilterClassName}-menu-item`, hashId, {
                [`${compactFilterClassName}-menu-item-selected`]: selected,
              })}
              onClick={() => {
                onWriteValue(field, option.value);
                onClosePanel('confirm');
              }}
              data-testid={`compact-filter-option-${field.key}-${String(option.value)}`}
            >
              <span
                className={clsx(
                  `${compactFilterClassName}-menu-item-label`,
                  hashId,
                )}
              >
                {option.label}
              </span>
              {selected ? (
                <CheckOutlined
                  aria-hidden
                  className={clsx(
                    `${compactFilterClassName}-menu-item-check`,
                    hashId,
                  )}
                />
              ) : null}
            </button>
          );
        })}
      </div>
    );
  }

  if (kind === 'multiple') {
    const enabledOptions = options.filter((option) => !option.disabled);
    const checkedEnabled = checkedValues.filter((value) =>
      enabledOptions.some((option) => option.value === value),
    );
    const allChecked =
      enabledOptions.length > 0 &&
      checkedEnabled.length === enabledOptions.length;
    const indeterminate =
      checkedEnabled.length > 0 &&
      checkedEnabled.length < enabledOptions.length;
    return (
      <div
        id={panelId}
        className={clsx(`${compactFilterClassName}-panel`, hashId)}
        data-testid="compact-filter-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={clsx(`${compactFilterClassName}-check-list`, hashId)}>
          <Checkbox
            className={clsx(`${compactFilterClassName}-check-all`, hashId)}
            checked={allChecked}
            indeterminate={indeterminate}
            disabled={interactiveDisabled}
            onChange={(event) =>
              setCheckedValues((checked) =>
                event.target.checked
                  ? [
                      ...checked.filter(
                        (value) =>
                          !enabledOptions.some(
                            (option) => option.value === value,
                          ),
                      ),
                      ...enabledOptions.map((option) => option.value),
                    ]
                  : checked.filter(
                      (value) =>
                        !enabledOptions.some(
                          (option) => option.value === value,
                        ),
                    ),
              )
            }
            data-testid="compact-filter-select-all"
          >
            {intl.getMessage('form.compactFilter.selectAll', '全选')}
          </Checkbox>
          {options.map((option) => (
            <Checkbox
              key={String(option.value)}
              disabled={interactiveDisabled || option.disabled}
              checked={checkedValues.includes(option.value)}
              onChange={(event) =>
                setCheckedValues((checked) =>
                  event.target.checked
                    ? [...checked, option.value]
                    : checked.filter((value) => value !== option.value),
                )
              }
              data-testid={`compact-filter-option-${field.key}-${String(option.value)}`}
            >
              {option.label}
            </Checkbox>
          ))}
        </div>
        {renderPanelFooter(() => onConfirmMultiple(field))}
      </div>
    );
  }

  if (kind === 'text') {
    const labelText = typeof field.label === 'string' ? field.label : field.key;
    const placeholderText =
      getFieldProps(field.element)?.placeholder ??
      `${intl.getMessage('tableForm.inputPlaceholder', '请输入')}${labelText}`;
    const InputComponent = field.password ? Input.Password : Input;
    return (
      <div
        id={panelId}
        className={clsx(`${compactFilterClassName}-panel`, hashId)}
        data-testid="compact-filter-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={clsx(`${compactFilterClassName}-panel-header`, hashId)}>
          {field.label}
        </div>
        <InputComponent
          ref={textEditInputRef}
          allowClear
          className={clsx(`${compactFilterClassName}-text-edit-input`, hashId)}
          data-testid="compact-filter-text-edit-input"
          aria-label={labelText}
          value={textEditValue}
          placeholder={
            typeof placeholderText === 'string' ? placeholderText : undefined
          }
          onChange={(event) => setTextEditValue(event.target.value)}
          onPressEnter={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) {
              return;
            }
            event.preventDefault();
            event.stopPropagation();
            onCommitTextEdit(field);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || event.keyCode === 229) {
              return;
            }
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              event.nativeEvent.stopPropagation();
              onClosePanel('cancel');
            }
          }}
        />
        {renderPanelFooter(() => onCommitTextEdit(field))}
      </div>
    );
  }

  if (kind === 'range' && isBuiltinRangeType(field.valueType)) {
    const rangeType = field.valueType;
    const isDateTimeRange = hasRangeShowTime(
      rangeType,
      getFieldProps(field.element),
    );
    return (
      <div
        id={panelId}
        className={clsx(
          `${compactFilterClassName}-panel`,
          isDateTimeRange && `${compactFilterClassName}-panel-range-datetime`,
          hashId,
        )}
        data-testid="compact-filter-panel"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={clsx(`${compactFilterClassName}-panel-header`, hashId)}>
          {field.label}
        </div>
        <ConfigProvider.ConfigContext.Provider value={innerConfigContext}>
          <BuiltinRangeFields
            key={`${field.key}-${rangeEditSession}`}
            field={field}
            rangeType={rangeType}
            rangeDraft={rangeDraft}
            rangeDraftRef={rangeDraftRef}
            updateRangeDraft={updateRangeDraft}
            onConfirm={() => onConfirmRange(field)}
            rejectedEmptySides={rejectedEmptySides}
            rangeEditSession={rangeEditSession}
            interactiveDisabled={interactiveDisabled}
            compactFilterClassName={compactFilterClassName}
            hashId={hashId}
            intl={intl}
            antdLocale={antdLocale}
          />
        </ConfigProvider.ConfigContext.Provider>
        {renderPanelFooter(() => onConfirmRange(field))}
      </div>
    );
  }

  // 自定义 range（如 valueTypeMap 注册的 textRange）与 generic：面板内原控件 + 确定/取消
  const existingFieldProps = getFieldProps(field.element);
  return (
    <div
      id={panelId}
      className={clsx(`${compactFilterClassName}-panel`, hashId)}
      data-testid="compact-filter-panel"
      onClick={(event) => event.stopPropagation()}
    >
      <div
        className={clsx(`${compactFilterClassName}-editor`, hashId)}
        key={field.key}
      >
        <ConfigProvider.ConfigContext.Provider value={innerConfigContext}>
          {React.cloneElement(field.element, {
            ...stripInitialValue(field, {
              formItemProps: {
                ...field.element.props.formItemProps,
                style: {
                  marginBlockEnd: 0,
                  ...(field.element.props.formItemProps?.style as
                    React.CSSProperties | undefined),
                },
              },
            }),
            // 面板中直接展示控件本身，而不是 light 模式的标签形态；标签名已在 chip 上，不重复
            label: undefined,
            title: undefined,
            fieldProps: {
              ...existingFieldProps,
              disabled: interactiveDisabled
                ? true
                : existingFieldProps?.disabled,
            },
            proFieldProps: {
              ...field.element.props.proFieldProps,
              light: false,
            },
          })}
        </ConfigProvider.ConfigContext.Provider>
      </div>
      {renderPanelFooter(() => onConfirmEditor(field))}
    </div>
  );
};
