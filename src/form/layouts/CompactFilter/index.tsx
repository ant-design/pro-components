import {
  CloseCircleFilled,
  CloseOutlined,
  SearchOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { omit } from '@rc-component/util';
import type { FormInstance, FormProps, InputRef, PopoverProps } from 'antd';
import { Button, ConfigProvider, Form, Input, Popover } from 'antd';
import { clsx } from 'clsx';
import React, {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useIntl } from '../../../provider';
import type { SizeType, TooltipPlacement } from '../../../utils/antdTypes';
import { useUrlSearchParams } from '../../../utils/hooks/useUrlSearchParams';
import { isDeepEqualReact } from '../../../utils/isDeepEqualReact';
import stringify from '../../../utils/stringify';
import type { CommonFormProps, ProFormInstance } from '../../BaseForm';
import { BaseForm } from '../../BaseForm';
import type { SubmitterProps } from '../../BaseForm/Submitter';
import { genUrlSyncParams } from '../../BaseForm/useUrlSync';
import type { ConvertValueTypeCache, RejectedEmptySides } from './builtinRange';
import {
  getForbiddenEmptySides,
  isBuiltinRangeType,
  isLockedRangeDraftReversed,
  isSameRangeValue,
  normalizeRangeOnConfirm,
  notifyRangeFieldOnChange,
  notifyRangeFieldOnOk,
  resolveRangeControlValue,
  toRangeDraft,
} from './builtinRange';
import { compactFilterFieldComponents } from './compactFilterFieldComponents';
import { FilterPanelContent, type PanelState } from './FilterPanelContent';
import { useStyle } from './style';
import { useTagsScroll } from './useTagsScroll';
import type {
  CompactFilterFormatTexts,
  FieldMeta,
  FilterElement,
} from './utils';
import {
  buildNestedValue,
  collectFields,
  formatValue,
  getEditKind,
  getFieldProps,
  getSelectBehavior,
  getValueByPath,
  isEmptyValue,
} from './utils';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export type BaseCompactFilterProps = {
  className?: string;
  /**
   * @name 默认展示为标签的字段 name 列表
   * @description 仅初始生效：未配置（或为空数组，等同未配置）时，初始值（initialValues / syncToUrl / request 回填）中有值的字段默认展示为标签，其余字段通过框尾添加区动态添加。嵌套 name 字段用点路径，如 `'user.name'`（对应 name={['user','name']}）。
   */
  defaultActiveFields?: string[];
  /**
   * @name 标签溢出时的展示方式
   * @description `scroll`（默认）单行横向滚动（带底部 overlay 细滚动条与溢出时右端「查看全部」图标）；`wrap` 多行换行展示。
   * @default 'scroll'
   */
  overflow?: 'scroll' | 'wrap';
  /**
   * @name 框尾添加区的占位文案
   * @default '点击此处添加筛选条件'（locale 文案）
   */
  placeholder?: string;
  /**
   * @name 输入框形态，透传 antd Input 的 variant
   * @description 未配置时跟随 antd Input 默认（outlined / ConfigProvider 全局 variant）。
   */
  variant?: 'outlined' | 'filled' | 'borderless' | 'underlined';
  /** @name 校验状态，透传 antd Input 的 status */
  status?: 'error' | 'warning';
  /**
   * @name 忽略 Form.Item rule 规则配置
   * @description 独立使用默认 false；在 ProTable 中 `search.filterType: 'compact'` 时默认 true（与 LightFilter 一致），显式配置以用户为准。
   * @default false
   */
  ignoreRules?: boolean;
  /**
   * @name 搜索按钮文案
   * @description 右侧搜索按钮是带搜索 icon 的 antd 默认（描边）按钮，此文案用作该按钮的 aria-label/title，并作为自定义 submitter.render 中提交按钮的文本。
   * @default '查询'（locale 文案）
   */
  searchText?: string;
  /**
   * @name 清除/重置文案（双重作用）
   * @description 用作框内清除按钮（antd Input allowClear 形态，点击清除所有条件）的 aria-label/title；自定义 submitter.render 时同时用作重置按钮文本（重置恢复初始条件，与清除语义不同）。
   * @default '清除'（locale 文案）；自定义 submitter 重置按钮默认 '重置'
   */
  resetText?: string;
  /**
   * @name 单个标签的最大宽度，超宽截断省略，关闭图标保留
   * @default 320
   */
  tagMaxWidth?: number;
  /**
   * @name 字段面板的弹出位置
   * @default 'bottomLeft'
   */
  placement?: TooltipPlacement;
  /** @name 透传给内部 Popover 的 props，如 classNames */
  popoverProps?: Omit<
    PopoverProps,
    'children' | 'content' | 'trigger' | 'open' | 'onOpenChange' | 'placement'
  >;
  /**
   * @name 清除所有条件时的回调
   * @description 点击框内清除按钮（清除全部条件，包括初始条件）时触发，先于 onReset({})；与 submitter 重置恢复初始条件是两种语义，ProTable 据此区分清除与重置（清除不走必填校验）。
   */
  onClear?: () => void;
  /**
   * @name 自定义标签渲染
   * @description 返回 false 时使用默认标签。disabled/readonly 时 closable 为 false，onClose 不生效。
   */
  tagRender?: (props: {
    name: string;
    label: React.ReactNode;
    value: unknown;
    valueText: string;
    closable: boolean;
    onClose: () => void;
  }) => React.ReactNode | false;
};

export type CompactFilterProps<
  T = Record<string, unknown>,
  U = Record<string, unknown>,
> = Omit<FormProps<T>, 'onFinish' | 'onReset'> &
  Omit<CommonFormProps<T, U>, 'loading'> &
  BaseCompactFilterProps & {
    /**
     * @name 搜索按钮 loading 状态
     * @description boolean 或 antd Button 的对象形态 `{ delay }`；同时反映到右侧搜索按钮与 submitter 提交按钮。
     */
    loading?: boolean | { delay?: number };
  };

const compactFilterResetPatched = Symbol('compactFilterResetPatched');

const isPopupElementOpen = (el: Element): boolean => {
  const htmlEl = el as HTMLElement;
  if (
    htmlEl.style.pointerEvents === 'none' ||
    htmlEl.style.display === 'none'
  ) {
    return false;
  }
  for (const cls of Array.from(htmlEl.classList)) {
    if (cls.endsWith('-hidden')) return false;
  }
  return true;
};

const CompactFilterContainer: React.FC<{
  items: React.ReactNode[];
  prefixCls: string;
  antdPrefixCls: string;
  hashId: string;
  size?: SizeType;
  variant?: 'outlined' | 'filled' | 'borderless' | 'underlined';
  /** 合并 ConfigProvider 后的实际 variant，用于判定搜索按钮是否降级为文字按钮 */
  effectiveVariant?: 'outlined' | 'filled' | 'borderless' | 'underlined';
  /** 继承 ConfigProvider.inputSearch.searchIcon（未配置时用 SearchOutlined） */
  searchIcon?: React.ReactNode;
  status?: 'error' | 'warning';
  disabled?: boolean;
  readonly?: boolean;
  overflow: 'scroll' | 'wrap';
  placeholder?: string;
  defaultActiveFields?: string[];
  initialValues?: Record<string, unknown>;
  form: FormInstance;
  searchText: string;
  autoFocusFirstInput?: boolean;
  placement?: TooltipPlacement;
  popoverProps?: BaseCompactFilterProps['popoverProps'];
  tagRender?: BaseCompactFilterProps['tagRender'];
  tagMaxWidth: number;
  resetText: string;
  showSearch: boolean;
  showClear: boolean;
  searchLoading: boolean | { delay?: number };
  isKeyPressSubmit: boolean;
  preserve?: boolean;
  formItemPreserve?: boolean;
  /** 用户自定义 submitter.render 的渲染结果（框外保留）；默认形态下为隐藏挂载的 submitter */
  submitterNode?: React.ReactNode;
  submitterOutside: boolean;
  resetSignal: number;
  clearSignal: number;
  /** 外部 resetFields 通知：count 递增触发，paths 为本次重置字段范围（undefined=全部，[]=无） */
  externalResetSignal: { count: number; paths?: (string | number)[][] };
  onSearch: () => void;
  onClear: (fieldNamePaths: (string | number)[][]) => void;
  onFieldChange: (field: FieldMeta, value: unknown, removed: boolean) => void;
}> = (props) => {
  const {
    items,
    prefixCls,
    antdPrefixCls,
    hashId,
    size = 'middle',
    variant,
    effectiveVariant,
    searchIcon,
    status,
    disabled,
    readonly,
    overflow,
    placeholder,
    defaultActiveFields,
    initialValues,
    form,
    searchText,
    autoFocusFirstInput,
    placement,
    popoverProps,
    tagRender,
    tagMaxWidth,
    resetText,
    showSearch,
    showClear,
    searchLoading,
    isKeyPressSubmit,
    preserve,
    formItemPreserve,
    submitterNode,
    submitterOutside,
    resetSignal,
    clearSignal,
    externalResetSignal,
    onSearch,
    onClear,
    onFieldChange,
  } = props;
  const intl = useIntl();
  const { locale: antdLocale, direction } = useContext(
    ConfigProvider.ConfigContext,
  );
  const compactFilterClassName = `${prefixCls}-compact-filter`;
  // 订阅 form store：外部 setFieldsValue/resetFields、request 异步回填、
  // syncToUrl 初始参数都以 store 实际值为准同步标签（#6）。
  const watchedValues = Form.useWatch(
    (allValues: Record<string, unknown>) => allValues,
    form,
  ) as Record<string, unknown> | undefined;
  const values: Record<string, unknown> = watchedValues ?? initialValues ?? {};
  const formatTexts: CompactFilterFormatTexts = {
    switchOpen: intl.getMessage('switch.open', '打开'),
    switchClose: intl.getMessage('switch.close', '关闭'),
  };
  const interactiveDisabled = !!disabled || !!readonly;
  const panelId = React.useId();
  const innerPopupClassName = `${compactFilterClassName}-inner-popup-${panelId.replace(
    /[^a-zA-Z0-9_-]/g,
    (ch) => `_${ch.charCodeAt(0).toString(16)}_`,
  )}`;

  const fields = useMemo(() => collectFields(items), [items]);
  const fieldMap = useMemo(
    () => new Map(fields.map((field) => [field.key, field])),
    [fields],
  );
  const kindMap = useMemo(
    () => new Map(fields.map((field) => [field.key, getEditKind(field)])),
    [fields],
  );
  // 字段首次挂载后剥离 initialValue：编辑面板与隐藏区之间切换会重新挂载
  // 字段，rc-form 会在 store 为空时再次注入 initialValue，导致清除后
  // 初始值复活。显式重置的恢复由父级 handleResetValues 补齐。
  const [initializedFieldKeys, setInitializedFieldKeys] = useState<Set<string>>(
    () => new Set(),
  );
  useEffect(() => {
    setInitializedFieldKeys((prev) => {
      const missing = fields.filter((field) => !prev.has(field.key));
      if (!missing.length) return prev;
      const next = new Set(prev);
      missing.forEach((field) => next.add(field.key));
      return next;
    });
  }, [fields]);
  const stripInitialValue = (
    field: FieldMeta,
    extraProps: Record<string, unknown>,
  ): Record<string, unknown> =>
    initializedFieldKeys.has(field.key)
      ? {
          ...extraProps,
          initialValue: undefined,
          // formItemProps.initialValue 同样会经 Form.Item 在重挂载时注入，
          // 必须一并剥离（且不能被后续 formItemProps 合并覆盖回来）
          formItemProps: {
            ...(field.element.props.formItemProps as
              Record<string, unknown> | undefined),
            ...((extraProps.formItemProps as
              Record<string, unknown> | undefined) || {}),
            initialValue: undefined,
          },
        }
      : extraProps;

  const computeDefaultActive = (
    sourceValues?: Record<string, unknown>,
  ): string[] => {
    const source = sourceValues ?? { ...initialValues, ...values };
    const withValues = fields
      .filter((field) => !isEmptyValue(getValueByPath(source, field.namePath)))
      .map((field) => field.key);
    if (defaultActiveFields?.length) {
      const pinned = defaultActiveFields.filter((name) => fieldMap.has(name));
      // defaultActiveFields 钉住的标签（可为空）+ store 中已有值的字段
      return [...new Set([...pinned, ...withValues])];
    }
    return withValues;
  };

  const [activeKeys, setActiveKeys] = useState<string[]>(() =>
    computeDefaultActive(),
  );
  const [panel, setPanel] = useState<PanelState>(null);
  // 同步追踪面板状态：点击标签/尾部切换面板时，React onClick 先于 Popover 的
  // outside-click dismiss 执行，dismiss 需据此判断面板是否已被本次点击切换。
  const panelRef = useRef<PanelState>(null);
  const updatePanel = (next: PanelState) => {
    panelRef.current = next;
    setPanel(next);
  };
  const [allOpen, setAllOpen] = useState(false);
  const [anchorLeft, setAnchorLeft] = useState(0);
  const [keyword, setKeyword] = useState('');
  const keywordRef = useRef(keyword);
  keywordRef.current = keyword;
  // 新增文本字段时的尾部前缀：不在标签区插空标签，
  // 而是直接在尾部主输入框左侧展示「字段名:」前缀，输入回车后落为正式标签。
  const [pendingTextKey, setPendingTextKey] = useState<string | null>(null);
  const pendingTextKeyRef = useRef<string | null>(null);
  const updatePendingTextKey = (next: string | null) => {
    pendingTextKeyRef.current = next;
    setPendingTextKey(next);
  };
  // 编辑已有文本标签的弹层草稿值
  const [textEditValue, setTextEditValue] = useState('');
  // 内置范围字段（数字 / 日期 / 时间范围）的竖排两行草稿值
  const [rangeDraft, setRangeDraft] = useState<[unknown, unknown]>([
    undefined,
    undefined,
  ]);
  const rangeDraftRef = useRef<[unknown, unknown]>([undefined, undefined]);
  const updateRangeDraft = (next: [unknown, unknown]) => {
    rangeDraftRef.current = next;
    setRangeDraft(next);
  };
  // 内置范围编辑器每次打开递增，作为其 React key：关闭动画结束前再次打开时
  // 面板内容实例会被复用，靠重新挂载清空上一轮编辑的端点激活记录
  const [rangeEditSession, setRangeEditSession] = useState(0);
  const [checkedValues, setCheckedValues] = useState<unknown[]>([]);
  const viewAllBtnRef = useRef<HTMLButtonElement>(null);
  const textEditInputRef = useRef<InputRef>(null);
  const pendingPropRef = useRef<HTMLSpanElement>(null);
  const [pendingWrapBreak, setPendingWrapBreak] = useState(false);
  const convertValueTypeCacheRef = useRef<ConvertValueTypeCache>(new Map());

  /** 本次通过添加区新插入、尚未确认取值的空标签（非文本字段），放弃编辑时移除 */
  const pendingNewKeyRef = useRef<string | null>(null);
  /** 范围/通用面板打开时的值快照，取消时回滚 */
  const snapshotRef = useRef<{
    key: string;
    field: FieldMeta;
    value: unknown;
    openingEditor?: boolean;
  } | null>(null);
  /** 最近一次确认被拒绝的范围端点（allowEmpty 显式禁止的端点还空着） */
  const [rejectedEmptySides, setRejectedEmptySides] =
    useState<RejectedEmptySides | null>(null);
  /** 关闭面板时待执行的回滚：延后到本次提交之后写入 */
  const pendingRollbackRef = useRef<{
    field: FieldMeta;
    value: unknown;
  } | null>(null);
  const onFieldChangeRef = useRef(onFieldChange);
  onFieldChangeRef.current = onFieldChange;

  /** 字段的值被明确清空时，丢弃它排队中的回滚 */
  const discardPendingRollback = (field: FieldMeta) => {
    if (pendingRollbackRef.current?.field.key === field.key) {
      pendingRollbackRef.current = null;
    }
  };

  // 面板原地切换到别的字段或添加列表时，当前编辑器随同一次提交卸载；
  // preserve=false 下这次卸载会把字段重置为初始值，而接手的字段要等这次
  // 提交之后的渲染才注册。回滚延后到提交之后写入，才不会被重置覆盖。
  useIsomorphicLayoutEffect(() => {
    const pending = pendingRollbackRef.current;
    if (!pending) return;
    pendingRollbackRef.current = null;
    form.setFieldsValue(
      buildNestedValue(pending.field.namePath, pending.value),
    );
    onFieldChange(pending.field, pending.value, pending.value === undefined);
  });

  // 字段从 fields 移除时，同步清理转换类型缓存与正在进行的编辑会话/草稿/待新增状态；
  // 通用/自定义范围编辑器直接写入表单，丢弃快照前须按移除前最后一次挂载的字段元数据
  // 判断合并 preserve，决定是否回滚未确认草稿。
  useEffect(() => {
    convertValueTypeCacheRef.current.forEach((_entry, key) => {
      if (!fieldMap.has(key)) {
        convertValueTypeCacheRef.current.delete(key);
      }
    });
    const activeSnapshot = snapshotRef.current;
    if (activeSnapshot) {
      const latestField = fieldMap.get(activeSnapshot.key);
      if (latestField) {
        activeSnapshot.field = latestField;
      }
    }
    const currentPanel = panelRef.current;
    if (currentPanel?.mode === 'edit' && !fieldMap.has(currentPanel.key)) {
      const snapshot = snapshotRef.current;
      if (snapshot && snapshot.key === currentPanel.key) {
        const fieldPreserve =
          snapshot.field.element.props.formItemProps?.preserve ??
          (snapshot.field.element.props as { preserve?: boolean }).preserve;
        const mergedPreserve =
          fieldPreserve ?? formItemPreserve ?? preserve ?? true;
        if (mergedPreserve) {
          const rollbackValue =
            pendingNewKeyRef.current === currentPanel.key
              ? undefined
              : snapshot.value;
          form.setFieldsValue(
            buildNestedValue(snapshot.field.namePath, rollbackValue),
          );
          onFieldChangeRef.current(
            snapshot.field,
            rollbackValue,
            rollbackValue === undefined,
          );
        }
      }
      snapshotRef.current = null;
      updateRangeDraft([undefined, undefined]);
      setTextEditValue('');
      setCheckedValues([]);
      updatePanel(null);
    }
    if (pendingNewKeyRef.current && !fieldMap.has(pendingNewKeyRef.current)) {
      const removedKey = pendingNewKeyRef.current;
      pendingNewKeyRef.current = null;
      setActiveKeys((keys) => keys.filter((key) => key !== removedKey));
    }
  }, [fieldMap, form, formItemPreserve, preserve]);

  const boxRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<InputRef>(null);

  const {
    tagsRef,
    tagsOverflow,
    scrollThumb,
    scrollEdges,
    scrollbarDragging,
    handleTagsScroll,
    handleScrollbarPointerDown,
  } = useTagsScroll({
    overflow,
    direction,
    disabled,
    compactFilterClassName,
    activeKeys,
    values,
    keyword,
    pendingTextKey,
  });

  const activeFields = activeKeys
    .map((key) => fieldMap.get(key))
    .filter((field): field is FieldMeta => !!field);
  const inactiveFields = fields.filter(
    (field) => !activeKeys.includes(field.key),
  );
  const pendingTextField = pendingTextKey
    ? fieldMap.get(pendingTextKey)
    : undefined;
  const editingField =
    panel?.mode === 'edit' ? fieldMap.get(panel.key) : undefined;
  const editingKind = editingField ? kindMap.get(editingField.key) : undefined;

  // 同一次点击的捕获或冒泡阶段都可能更新表单。在隐藏字段卸载前读最新值，
  // 若 preserve=false 导致卸载时丢值或回退到初始值，仅在面板打开时恢复一次。
  const openingValue =
    editingField && snapshotRef.current?.openingEditor
      ? form.getFieldValue(editingField.namePath)
      : undefined;
  useIsomorphicLayoutEffect(() => {
    const snapshot = snapshotRef.current;
    if (
      !editingField ||
      !snapshot?.openingEditor ||
      snapshot.key !== editingField.key
    )
      return;
    snapshotRef.current = {
      key: snapshot.key,
      field: snapshot.field,
      value: openingValue,
    };
    if (
      !isDeepEqualReact(form.getFieldValue(editingField.namePath), openingValue)
    ) {
      form.setFieldValue(editingField.namePath, openingValue);
    }
  }, [editingField, form, openingValue]);

  // wrap 模式下测量最后一枚标签同行剩余空间：不足以同时容纳「字段名:」与尾部
  // 输入框时，在待输入前缀前插入换行占位，保证前缀与输入框始终留在同一行。
  useIsomorphicLayoutEffect(() => {
    if (overflow !== 'wrap' || !pendingTextField || !activeFields.length) {
      setPendingWrapBreak(false);
      return undefined;
    }
    const measure = () => {
      const pendingEl = pendingPropRef.current;
      const inputEl = tailRef.current?.input;
      const wrapper = inputEl?.parentElement;
      if (!pendingEl || !inputEl || !wrapper) return;
      const wrapperRect = wrapper.getBoundingClientRect();
      if (wrapperRect.width <= 0) return;
      const chips = wrapper.querySelectorAll<HTMLElement>(
        `.${compactFilterClassName}-tag, .${compactFilterClassName}-tag-custom`,
      );
      const lastChip = chips[chips.length - 1];
      if (!lastChip) {
        setPendingWrapBreak(false);
        return;
      }
      const wrapperStyle = window.getComputedStyle(wrapper);
      const isRtl = direction === 'rtl' || wrapperStyle.direction === 'rtl';
      const borderLeft = parseFloat(wrapperStyle.borderLeftWidth) || 0;
      const borderRight = parseFloat(wrapperStyle.borderRightWidth) || 0;
      const paddingLeft = parseFloat(wrapperStyle.paddingLeft) || 0;
      const paddingRight = parseFloat(wrapperStyle.paddingRight) || 0;
      const gap = parseFloat(wrapperStyle.columnGap) || 4;
      const lastChipRect = lastChip.getBoundingClientRect();
      const contentWidth = Math.max(
        0,
        wrapperRect.width -
          borderLeft -
          borderRight -
          paddingLeft -
          paddingRight,
      );
      const remaining = isRtl
        ? lastChipRect.left - (wrapperRect.left + borderLeft + paddingLeft)
        : wrapperRect.right - borderRight - paddingRight - lastChipRect.right;
      const pendingWidth = pendingEl.getBoundingClientRect().width;
      const inputMinWidth = Math.min(120, contentWidth * 0.4);
      const suffixEl = wrapper.querySelector<HTMLElement>(
        `.${antdPrefixCls}-input-suffix`,
      );
      const suffixStyle = suffixEl ? window.getComputedStyle(suffixEl) : null;
      const suffixInFlow =
        !!suffixEl &&
        !!suffixStyle &&
        suffixStyle.display !== 'none' &&
        suffixStyle.position !== 'absolute' &&
        suffixStyle.position !== 'fixed';
      const suffixWidth = suffixInFlow
        ? suffixEl.getBoundingClientRect().width
        : 0;
      const needed =
        gap +
        pendingWidth +
        gap +
        inputMinWidth +
        (suffixInFlow ? gap + suffixWidth : 0);
      setPendingWrapBreak(remaining < needed + 1);
    };
    measure();
    window.addEventListener('resize', measure);
    let observer: ResizeObserver | undefined;
    const wrapper = tailRef.current?.input?.parentElement;
    if (typeof ResizeObserver !== 'undefined' && wrapper) {
      observer = new ResizeObserver(measure);
      observer.observe(wrapper);
      const suffixEl = wrapper.querySelector<HTMLElement>(
        `.${antdPrefixCls}-input-suffix`,
      );
      if (suffixEl) observer.observe(suffixEl);
    }
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [
    overflow,
    pendingTextField,
    activeFields.length,
    activeKeys,
    values,
    keyword,
    size,
    showSearch,
    showClear,
    direction,
    compactFilterClassName,
    antdPrefixCls,
  ]);

  // 重置后标签恢复到初始条件（defaultActiveFields / initialValues 有值的字段）
  const firstResetSignal = useRef(resetSignal);
  useEffect(() => {
    if (resetSignal === firstResetSignal.current) return;
    // reset 以 store 实际值为准（resetFields 已恢复 initial/request/url 值）
    setActiveKeys(
      computeDefaultActive(
        (form.getFieldsValue(true) || {}) as Record<string, unknown>,
      ),
    );
    updatePanel(null);
    setAllOpen(false);
    updatePendingTextKey(null);
    setKeyword('');
    pendingNewKeyRef.current = null;
    snapshotRef.current = null;
    // computeDefaultActive 依赖当次渲染的 fields/initialValues，仅在 resetSignal 变化时执行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  // 清除按钮：清空全部标签（包括 initialValues / defaultActiveFields 的初始标签），
  // 与自定义 submitter 重置恢复初始条件是两种语义。
  const firstClearSignal = useRef(clearSignal);
  useEffect(() => {
    if (clearSignal === firstClearSignal.current) return;
    setActiveKeys([]);
    updatePanel(null);
    setAllOpen(false);
    updatePendingTextKey(null);
    setKeyword('');
    pendingNewKeyRef.current = null;
    snapshotRef.current = null;
  }, [clearSignal]);

  // 面板打开期间外部 resetFields 命中当前编辑字段：取消基线更新为
  // 重置后的 store 值——既不能把重置前快照写回，重置后再编辑取消
  // 也要能回滚到重置值；多选勾选与文本编辑草稿同步为重置后的 store 值。
  // 未命中（resetFields([]) 或只重置其他字段）不影响编辑状态。
  const firstExternalResetCount = useRef(externalResetSignal.count);
  useEffect(() => {
    if (externalResetSignal.count === firstExternalResetCount.current) return;
    const currentPanel = panelRef.current;
    if (currentPanel?.mode !== 'edit') return;
    const field = fieldMap.get(currentPanel.key);
    if (!field) return;
    const { paths } = externalResetSignal;
    const hit =
      paths === undefined ||
      paths.some((path) => {
        const minLength = Math.min(path.length, field.namePath.length);
        return path
          .slice(0, minLength)
          .every((key, index) => key === field.namePath[index]);
      });
    if (!hit) return;
    if (snapshotRef.current?.key === field.key) {
      snapshotRef.current = {
        key: field.key,
        field,
        value: form.getFieldValue(field.namePath),
      };
    }
    if (kindMap.get(field.key) === 'multiple') {
      const value = form.getFieldValue(field.namePath);
      setCheckedValues(Array.isArray(value) ? value : []);
    }
    if (kindMap.get(field.key) === 'text') {
      const value = form.getFieldValue(field.namePath);
      setTextEditValue(
        value === undefined || value === null ? '' : String(value),
      );
    }
    if (
      kindMap.get(field.key) === 'range' &&
      isBuiltinRangeType(field.valueType)
    ) {
      const value = form.getFieldValue(field.namePath);
      updateRangeDraft(
        toRangeDraft(
          field,
          resolveRangeControlValue(
            field,
            value,
            form.getFieldsValue(true) as Record<string, unknown>,
            convertValueTypeCacheRef.current,
          ),
          antdLocale?.DatePicker?.lang?.locale,
        ),
      );
    }
    // 仅在 externalResetSignal 变化时执行，fieldMap/kindMap 取当次渲染值
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalResetSignal]);

  // 外部值同步：store 中字段由空变有值时补标签，由有值变空时撤标签
  // （formRef.setFieldsValue/resetFields、request 回填、syncToUrl）。
  // 正在编辑/待确认/被 defaultActiveFields 钉住的空标签不撤。
  const prevValuesRef = useRef<Record<string, unknown> | null>(null);
  useEffect(() => {
    const prev = prevValuesRef.current;
    prevValuesRef.current = values;
    if (!prev) {
      // 首帧以 computeDefaultActive 为准；但 store 首帧后才填充
      // （字段注册/request 首包）时补齐有值字段标签
      setActiveKeys((keys) => {
        const missing = fields
          .filter(
            (field) =>
              !keys.includes(field.key) &&
              !isEmptyValue(getValueByPath(values, field.namePath)),
          )
          .map((field) => field.key);
        return missing.length ? [...keys, ...missing] : keys;
      });
      return;
    }
    setActiveKeys((keys) => {
      let next = keys;
      fields.forEach((field) => {
        const wasEmpty = isEmptyValue(getValueByPath(prev, field.namePath));
        const isEmpty = isEmptyValue(getValueByPath(values, field.namePath));
        if (wasEmpty && !isEmpty && !next.includes(field.key)) {
          next = [...next, field.key];
          if (
            pendingTextKeyRef.current === field.key &&
            !keywordRef.current.trim()
          ) {
            updatePendingTextKey(null);
          }
        } else if (
          !wasEmpty &&
          isEmpty &&
          next.includes(field.key) &&
          !(defaultActiveFields || []).includes(field.key) &&
          pendingNewKeyRef.current !== field.key &&
          !(
            panelRef.current?.mode === 'edit' &&
            panelRef.current.key === field.key
          )
        ) {
          next = next.filter((key) => key !== field.key);
        }
      });
      return next;
    });
    // fields/defaultActiveFields 变化时以最新清单为准，values 是触发源
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  // initialValues 后到（异步拿到后才传入）：深比较变化时同步进 store，
  // 标签由上面的 store 订阅补齐。相同内容重渲染不重复应用，不覆盖用户编辑。
  const prevInitialValuesRef = useRef(initialValues);
  useEffect(() => {
    const prev = prevInitialValuesRef.current;
    prevInitialValuesRef.current = initialValues;
    if (!initialValues || isDeepEqualReact(prev, initialValues)) return;
    form.setFieldsValue(initialValues as Record<string, unknown>);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues]);

  // autoFocusFirstInput 只聚焦尾部添加区，绝不聚焦隐藏挂载字段
  const autoFocusedRef = useRef(false);
  useEffect(() => {
    if (!autoFocusFirstInput || autoFocusedRef.current) return;
    autoFocusedRef.current = true;
    tailRef.current?.focus({ preventScroll: true });
  }, [autoFocusFirstInput]);

  // 文本编辑弹层打开时把焦点落到弹层输入框并将光标置尾（不触发页面滚动）
  useEffect(() => {
    if (panel?.mode !== 'edit' || editingKind !== 'text') return undefined;
    const raf = requestAnimationFrame(() => {
      textEditInputRef.current?.focus({ cursor: 'end', preventScroll: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [panel, editingKind]);

  const anchorToElement = (el: HTMLElement | null) => {
    const box = boxRef.current;
    if (!box || !el) return;
    const boxRect = box.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    const isRtlBox =
      direction === 'rtl' || window.getComputedStyle(box).direction === 'rtl';
    if (isRtlBox) {
      const minLeft = Math.min(200, boxRect.width);
      setAnchorLeft(
        Math.min(boxRect.width, Math.max(minLeft, rect.right - boxRect.left)),
      );
      return;
    }
    const maxLeft = Math.max(0, boxRect.width - 200);
    setAnchorLeft(Math.min(Math.max(0, rect.left - boxRect.left), maxLeft));
  };

  const writeValue = (field: FieldMeta, value: unknown) => {
    form.setFieldsValue(buildNestedValue(field.namePath, value));
    onFieldChange(field, value, false);
  };

  const isFieldLocked = (field: FieldMeta) =>
    interactiveDisabled || field.disabled || field.readonly;

  const removeField = (field: FieldMeta, force = false) => {
    if (!force && isFieldLocked(field)) return;
    discardPendingRollback(field);
    setActiveKeys((keys) => keys.filter((key) => key !== field.key));
    if (pendingTextKeyRef.current === field.key) {
      updatePendingTextKey(null);
      setKeyword('');
    }
    if (pendingNewKeyRef.current === field.key) {
      pendingNewKeyRef.current = null;
    }
    form.setFieldsValue(buildNestedValue(field.namePath, undefined));
    onFieldChange(field, undefined, true);
  };

  /**
   * 关闭面板。cancel/dismiss 时：多选不回填；范围/通用回滚到打开时快照；
   * 本次新插入的空标签直接移除（放弃添加时不留空标签）。
   */
  const closePanel = (reason: 'confirm' | 'cancel' | 'dismiss') => {
    const currentPanel = panelRef.current;
    if (!currentPanel) return;
    if (currentPanel.mode === 'edit' && reason !== 'confirm') {
      const field = fieldMap.get(currentPanel.key);
      const kind = field ? kindMap.get(field.key) : undefined;
      if (field && (kind === 'range' || kind === 'generic')) {
        const snapshot = snapshotRef.current;
        if (pendingNewKeyRef.current === field.key) {
          removeField(field, true);
        } else if (snapshot && snapshot.key === field.key) {
          pendingRollbackRef.current = { field, value: snapshot.value };
        }
      } else if (
        field &&
        pendingNewKeyRef.current === field.key &&
        isEmptyValue(getValueByPath(values, field.namePath))
      ) {
        removeField(field, true);
      }
    }
    if (reason === 'confirm') {
      pendingNewKeyRef.current = null;
    }
    snapshotRef.current = null;
    setRejectedEmptySides(null);
    updatePanel(null);
  };
  const closePanelRef = useRef(closePanel);
  closePanelRef.current = closePanel;

  const hasOpenInnerDropdown = (
    panelEl: HTMLElement | null,
    target: EventTarget | null,
  ): boolean => {
    if (!panelEl) return false;
    if (
      Array.from(document.querySelectorAll(`.${innerPopupClassName}`)).some(
        isPopupElementOpen,
      )
    ) {
      return true;
    }
    if (
      panelEl.querySelector(
        `[role="combobox"][aria-expanded="true"], [aria-haspopup][aria-expanded="true"], .${antdPrefixCls}-select-open, .${antdPrefixCls}-dropdown-open, .${antdPrefixCls}-popover-open, [class*="-select-open"], [class*="-dropdown-open"]`,
      )
    ) {
      return true;
    }
    if (target instanceof Element) {
      const targetPickerDropdown = target.closest(
        `.${antdPrefixCls}-picker-dropdown, [class*="-picker-dropdown"]`,
      );
      if (
        targetPickerDropdown &&
        isPopupElementOpen(targetPickerDropdown) &&
        panelEl.querySelector(`.${antdPrefixCls}-picker, [class*="-picker"]`)
      ) {
        return true;
      }
    }
    return false;
  };
  const hasOpenInnerDropdownRef = useRef(hasOpenInnerDropdown);
  hasOpenInnerDropdownRef.current = hasOpenInnerDropdown;

  // Esc 关闭面板（等同取消）、查看全部/折叠浮层与尾部待输入前缀；
  // 面板内嵌控件（DatePicker/TimePicker/Select/Cascader/TreeSelect 等）
  // 下拉展开时，捕获阶段先记录状态，冒泡阶段跳过关闭面板，让内层下拉优先收起。
  useEffect(() => {
    if (!panel && !allOpen && !pendingTextKey) return;
    const innerDropdownOpenEvents = new WeakSet<KeyboardEvent>();
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key !== 'Escape') return;
      if (!panelRef.current) return;
      const panelEl = document.getElementById(panelId);
      if (hasOpenInnerDropdownRef.current(panelEl, event.target)) {
        innerDropdownOpenEvents.add(event);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (innerDropdownOpenEvents.has(event)) {
        // 焦点位于内层控件自身的输入/组合框时，内层控件已在 React 阶段触发关闭，
        // 阻止冒泡避免外层 Modal / Drawer 或自定义 window 监听同时响应；
        // 焦点在外部/弹层区域时保留冒泡，让 Portal 的 window onEsc 收起内层弹层。
        const panelEl = document.getElementById(panelId);
        if (
          panelEl &&
          event.target instanceof Element &&
          panelEl.contains(event.target) &&
          event.target.closest(
            `[role="combobox"], .${antdPrefixCls}-picker-input, [class*="-picker-input"]`,
          )
        ) {
          event.stopPropagation();
        }
        return;
      }
      const handled = Boolean(
        panelRef.current || allOpen || pendingTextKeyRef.current,
      );
      if (panelRef.current) closePanelRef.current('cancel');
      setAllOpen(false);
      if (pendingTextKeyRef.current) {
        updatePendingTextKey(null);
        setKeyword('');
      }
      if (handled) event.stopPropagation();
    };
    document.addEventListener('keydown', onKeyDownCapture, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDownCapture, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [panel, allOpen, pendingTextKey, panelId, antdPrefixCls]);

  // 面板打开后切 disabled/readonly：立即关闭面板、浮层与尾部待输入前缀，
  // 并同步取消该前缀的草稿文字，避免恢复启用后按回车落入其他字段。
  useEffect(() => {
    if (!interactiveDisabled) return;
    if (panelRef.current) closePanelRef.current('cancel');
    setAllOpen(false);
    if (pendingTextKeyRef.current) {
      updatePendingTextKey(null);
      setKeyword('');
    }
  }, [interactiveDisabled]);

  // 尾部前缀目标字段被动态移除、锁定或切换为非普通文本字段时，同步取消该前缀草稿
  useEffect(() => {
    if (!pendingTextKey) return;
    const target = fieldMap.get(pendingTextKey);
    if (
      !target ||
      kindMap.get(target.key) !== 'text' ||
      target.password ||
      interactiveDisabled ||
      target.disabled ||
      target.readonly
    ) {
      updatePendingTextKey(null);
      setKeyword('');
    }
  }, [pendingTextKey, fieldMap, kindMap, interactiveDisabled]);

  // 面板外部点击关闭：Popover 不用 trigger="click" 的 outside dismiss——
  // 面板内嵌套弹层（日期/下拉选择器）渲染在 body 中，会被 rc-trigger
  // 当成外部点击误关面板（如 dateRange 选一个日期就关闭）。
  // 改为自有判定：点击在框体、面板本身或嵌套弹层内都不关闭，
  // 只有真正点到组件外部才 dismiss。
  useEffect(() => {
    if (!panel && !allOpen && !pendingTextKey) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (boxRef.current?.contains(target)) return;
      if (
        target.closest(
          `.${innerPopupClassName}, .${antdPrefixCls}-popover, [class*="-picker-dropdown"], [class*="-select-dropdown"], [class*="-cascader-dropdown"], [class*="-tree-select-dropdown"], [class*="-dropdown"]`,
        )
      ) {
        return;
      }
      if (panelRef.current) closePanelRef.current('dismiss');
      setAllOpen(false);
      // 尚未键入内容就点到组件外部时，收起空的「字段名:」前缀，不留空提示
      if (pendingTextKeyRef.current && !keywordRef.current.trim()) {
        updatePendingTextKey(null);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [panel, allOpen, pendingTextKey, antdPrefixCls, innerPopupClassName]);

  const openEdit = (field: FieldMeta, anchorEl?: HTMLElement | null) => {
    if (anchorEl) anchorToElement(anchorEl);
    const kind = kindMap.get(field.key);
    const current = form.getFieldValue(field.namePath);
    if (kind === 'text') {
      setTextEditValue(
        current === undefined || current === null ? '' : String(current),
      );
    }
    if (kind === 'multiple') {
      setCheckedValues(Array.isArray(current) ? [...current] : []);
    }
    if (kind === 'range' && isBuiltinRangeType(field.valueType)) {
      snapshotRef.current = null;
      setRangeEditSession((session) => session + 1);
      updateRangeDraft(
        toRangeDraft(
          field,
          resolveRangeControlValue(
            field,
            current,
            form.getFieldsValue(true) as Record<string, unknown>,
            convertValueTypeCacheRef.current,
          ),
          antdLocale?.DatePicker?.lang?.locale,
        ),
      );
    } else if (kind === 'range' || kind === 'generic') {
      snapshotRef.current = {
        key: field.key,
        field,
        value: current,
        openingEditor: true,
      };
    } else {
      snapshotRef.current = null;
    }
    updatePanel({ mode: 'edit', key: field.key });
  };

  /** 点击标签编辑：统一弹出选值/文本编辑面板锚定标签下方 */
  const handleTagClick = (
    field: FieldMeta,
    el: HTMLElement,
    inAllPanel = false,
  ) => {
    if (isFieldLocked(field)) return;
    setAllOpen(false);
    if (pendingTextKeyRef.current) {
      updatePendingTextKey(null);
      setKeyword('');
    }
    if (panel?.mode === 'edit' && panel.key === field.key) {
      closePanel('cancel');
      return;
    }
    if (panel) closePanel('cancel');
    openEdit(field, inAllPanel ? (viewAllBtnRef.current ?? el) : el);
  };

  /**
   * 从字段列表添加字段：
   * - 普通文本字段：不在标签区插空标签，而在尾部主输入框左侧
   *   展示「字段名:」前缀并聚焦尾部输入框，回车落为正式标签；
   * - 密码字段（antd Input.Search 内部固定 type="search" 无法掩码）及其他字段：
   *   弹出对应的选值/密码编辑面板。
   */
  const addField = (field: FieldMeta) => {
    if (isFieldLocked(field)) return;
    if (kindMap.get(field.key) === 'text' && !field.password) {
      updatePanel(null);
      updatePendingTextKey(field.key);
      setKeyword('');
      tailRef.current?.focus({ preventScroll: true });
      requestAnimationFrame(() => {
        tailRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    setActiveKeys((keys) =>
      keys.includes(field.key) ? keys : [...keys, field.key],
    );
    pendingNewKeyRef.current = field.key;
    openEdit(field);
  };

  const openAddPanel = () => {
    if (interactiveDisabled) return;
    // 正在尾部输入指定文本字段值时，点击输入框不弹字段列表
    if (pendingTextKeyRef.current) return;
    // 全部字段都已选择时也打开面板，提示没有更多筛选条件，而不是点击无反应
    if (panel?.mode === 'add') return;
    if (panel) closePanel('cancel');
    anchorToElement(tailRef.current?.input ?? null);
    updatePanel({ mode: 'add' });
  };

  const commitTextEdit = (field: FieldMeta) => {
    if (interactiveDisabled) return;
    // 密码允许包含首尾空格，不得裁剪；普通文本字段去首尾空白
    const nextValue = field.password ? textEditValue : textEditValue.trim();
    if (!nextValue) {
      if ((defaultActiveFields || []).includes(field.key)) {
        writeValue(field, undefined);
      } else {
        removeField(field, true);
      }
    } else {
      writeValue(field, nextValue);
    }
    closePanel('confirm');
  };

  /**
   * 尾部主输入框回车或点右侧搜索按钮提交：
   * - 若当前已通过添加列表选定文本字段前缀（pendingTextKey），直接落到该字段；
   * - 否则按关键字规则落到第一个未激活的普通文本字段（跳过密码字段）；
   * - thenSearch 为点击右侧搜索按钮时，先把输入落为标签再一并查询。
   */
  const commitKeyword = (
    rawText?: string,
    thenSearch = false,
    allowSearch = true,
  ) => {
    const text = (rawText ?? keyword).trim();
    const pendingKey = pendingTextKeyRef.current;
    if (pendingKey) {
      const pendingField = fieldMap.get(pendingKey);
      updatePendingTextKey(null);
      if (
        !pendingField ||
        kindMap.get(pendingField.key) !== 'text' ||
        pendingField.password ||
        isFieldLocked(pendingField)
      ) {
        // 目标字段已失效（被动态移除或锁定）：取消定向草稿，不回落到自动关键字匹配
        setKeyword('');
        closePanel('cancel');
        if (thenSearch && allowSearch) onSearch();
        return;
      }
      if (!text) {
        // 选中字段前缀但未输入内容：回车仅退出前缀不触发查询，
        // 点击搜索按钮则退出前缀并正常查询。
        setKeyword('');
        closePanel('cancel');
        if (thenSearch && allowSearch) onSearch();
        return;
      }
      if (!activeKeys.includes(pendingField.key)) {
        setActiveKeys((keys) => [...keys, pendingField.key]);
      }
      writeValue(pendingField, text);
      setKeyword('');
      updatePanel(null);
      pendingNewKeyRef.current = null;
      if (thenSearch) {
        onSearch();
      }
      return;
    }
    if (!text) {
      closePanel('cancel');
      // 尾部回车提交尊重 isKeyPressSubmit（submitter={false} 时按文档
      // 回车仍可提交）；点击搜索按钮（thenSearch）不受此限制。
      if (allowSearch) onSearch();
      return;
    }
    const textFields = fields.filter(
      (field) =>
        kindMap.get(field.key) === 'text' &&
        !field.password &&
        !isFieldLocked(field),
    );
    const target =
      textFields.find((field) => !activeKeys.includes(field.key)) ??
      textFields[0];
    if (!target) {
      // 无可用文本字段：关键字不落为条件，但回车/搜索仍执行查询，不静默无反应
      closePanel('cancel');
      if (allowSearch) onSearch();
      return;
    }
    if (!activeKeys.includes(target.key)) {
      setActiveKeys((keys) => [...keys, target.key]);
    }
    writeValue(target, text);
    setKeyword('');
    updatePanel(null);
    pendingNewKeyRef.current = null;
    if (thenSearch) {
      onSearch();
    }
  };

  /**
   * 清除按钮：清除所有条件（全部标签与值，包括初始条件，尾部输入与前缀一并清空），
   * 不是恢复初始条件。本地先清标签与 form store，再走 onClear 通知外部
   * （onReset 空条件，ProTable 场景据此立即以空条件重新查询）。
   */
  const handleClear = () => {
    if (interactiveDisabled) return;
    // 先通知父级按字段清单清 store 残留值/URL 并以空条件 onReset，
    // 再清本地标签状态（父级 clearSignal 也会同步）。
    onClear(fields.map((field) => field.namePath));
    updatePanel(null);
    setAllOpen(false);
    updatePendingTextKey(null);
    setKeyword('');
    pendingNewKeyRef.current = null;
    snapshotRef.current = null;
    setActiveKeys([]);
    fields.forEach((field) => {
      form.setFieldsValue(buildNestedValue(field.namePath, undefined));
    });
    form.setFields(
      fields.map((field) => ({ name: field.namePath, errors: [] })),
    );
  };

  // Input.Search 回车会先触发 onPressEnter 再触发 onSearch，
  // 回车语义（落关键字标签 / 空回车查询）在 onPressEnter 处理，onSearch 需跳过这一次。
  const suppressSearchRef = useRef(false);

  const confirmMultiple = (field: FieldMeta) => {
    if (interactiveDisabled) return;
    if (!checkedValues.length) {
      removeField(field, true);
      updatePanel(null);
      pendingNewKeyRef.current = null;
      return;
    }
    writeValue(field, checkedValues);
    closePanel('confirm');
  };

  const confirmRange = (field: FieldMeta) => {
    if (interactiveDisabled) return;
    if (
      isLockedRangeDraftReversed(
        field,
        rangeDraftRef.current,
        interactiveDisabled,
        antdLocale?.DatePicker?.lang?.locale,
      )
    ) {
      return;
    }
    // 与 RangePicker 的 allowEmpty 校验一致：非空范围里被显式禁止为空的端点
    // 必须已填写，否则不提交、面板保持打开并标出缺失的端点。
    // 清除按钮只能防止把已填的端点清空，防不住「从空范围只填另一端」
    const forbiddenEmpty = getForbiddenEmptySides(
      rangeDraftRef.current,
      getFieldProps(field.element)?.allowEmpty,
    );
    if (forbiddenEmpty) {
      setRejectedEmptySides({
        key: field.key,
        sides: forbiddenEmpty,
        draftKeys: [
          stringify(rangeDraftRef.current[0]) ?? '',
          stringify(rangeDraftRef.current[1]) ?? '',
        ],
      });
      return;
    }
    setRejectedEmptySides(null);
    const rawNextPair = normalizeRangeOnConfirm(
      field,
      rangeDraftRef.current,
      interactiveDisabled,
      antdLocale?.DatePicker?.lang?.locale,
    );
    const fieldNormalize = (field.element.props.formItemProps?.normalize ??
      field.element.props.normalize) as
      | ((
          value: unknown,
          prevValue: unknown,
          allValues: Record<string, unknown>,
        ) => unknown)
      | undefined;
    const nextValue =
      typeof fieldNormalize === 'function'
        ? fieldNormalize(
            rawNextPair,
            form.getFieldValue(field.namePath),
            form.getFieldsValue(true) as Record<string, unknown>,
          )
        : rawNextPair;
    // 与 RangePicker 一致：最终值与表单当前值相同（未做修改，或改回了原值）时
    // 只关闭面板，不写回、不触发 onChange / onOk
    if (
      !isEmptyValue(nextValue) &&
      isSameRangeValue(nextValue, form.getFieldValue(field.namePath))
    ) {
      closePanel('confirm');
      return;
    }
    const isDateLikeItem = (item: unknown): boolean =>
      item !== null &&
      typeof item === 'object' &&
      typeof (item as { format?: unknown }).format === 'function';
    // 日期范围的 fieldProps.onChange / onOk 契约始终接收 Dayjs 元组；
    // 若 normalize 把范围转为自定义存储对象或字符串，表单使用 nextValue，回调仍传控件值。
    const rangeOnChangeValue =
      field.valueType === 'digitRange'
        ? isEmptyValue(nextValue) || Array.isArray(nextValue)
          ? nextValue
          : rawNextPair
        : isEmptyValue(nextValue)
          ? undefined
          : Array.isArray(nextValue) &&
              nextValue.every((item) => item == null || isDateLikeItem(item))
            ? nextValue
            : rawNextPair;
    if (isEmptyValue(nextValue)) {
      if (
        pendingNewKeyRef.current === field.key ||
        !(defaultActiveFields || []).includes(field.key)
      ) {
        if (nextValue === undefined) {
          removeField(field, true);
        } else {
          setActiveKeys((keys) => keys.filter((key) => key !== field.key));
          if (pendingNewKeyRef.current === field.key) {
            pendingNewKeyRef.current = null;
          }
          form.setFieldsValue(buildNestedValue(field.namePath, nextValue));
          onFieldChange(field, nextValue, true);
        }
        notifyRangeFieldOnChange(field, rangeOnChangeValue);
        notifyRangeFieldOnOk(field, rangeOnChangeValue);
        updatePanel(null);
        pendingNewKeyRef.current = null;
        return;
      }
      writeValue(field, nextValue);
      notifyRangeFieldOnChange(field, rangeOnChangeValue);
      notifyRangeFieldOnOk(field, rangeOnChangeValue);
      closePanel('confirm');
      return;
    }
    writeValue(field, nextValue);
    notifyRangeFieldOnChange(field, rangeOnChangeValue);
    notifyRangeFieldOnOk(field, rangeOnChangeValue);
    closePanel('confirm');
  };

  const confirmEditor = (field: FieldMeta) => {
    if (interactiveDisabled) return;
    const current = form.getFieldValue(field.namePath);
    // 编辑期间值同步会保留标签。非 defaultActiveFields 钉住字段及带标签多选清空后，确认时移除标签。
    const previous = snapshotRef.current?.value;
    const { native, multiple } = getSelectBehavior(field.element);
    const clearedMultipleSelect =
      native && multiple && Array.isArray(previous) && previous.length > 0;
    if (
      isEmptyValue(current) &&
      (pendingNewKeyRef.current === field.key ||
        clearedMultipleSelect ||
        !(defaultActiveFields || []).includes(field.key))
    ) {
      removeField(field, true);
      updatePanel(null);
      pendingNewKeyRef.current = null;
      snapshotRef.current = null;
      return;
    }
    onFieldChange(field, current, current === undefined);
    closePanel('confirm');
  };

  const renderChip = (field: FieldMeta, inAllPanel = false) => {
    const kind = kindMap.get(field.key) ?? 'generic';
    // 范围/通用面板编辑中，标签仍展示打开时的快照值，确定后才更新
    const storeValue = getValueByPath(values, field.namePath);
    const displayValue =
      panel?.mode === 'edit' &&
      panel.key === field.key &&
      snapshotRef.current?.key === field.key
        ? snapshotRef.current.value
        : storeValue === undefined
          ? form.getFieldValue(field.namePath)
          : storeValue;
    const formatInputValue = isBuiltinRangeType(field.valueType)
      ? resolveRangeControlValue(
          field,
          displayValue,
          form.getFieldsValue(true) as Record<string, unknown>,
          convertValueTypeCacheRef.current,
        )
      : displayValue;
    const valueText = formatValue(
      field.element,
      formatInputValue,
      kind,
      formatTexts,
      field.valueType,
    );
    const labelText = typeof field.label === 'string' ? field.label : field.key;

    const isDisabled = !!disabled || field.disabled;
    const isReadonly = !isDisabled && (!!readonly || field.readonly);
    const locked = isDisabled || isReadonly;
    const custom = tagRender?.({
      name: field.key,
      label: field.label,
      value: displayValue,
      valueText,
      closable: !locked,
      onClose: () => removeField(field),
    });
    if (custom !== undefined && custom !== false) {
      return (
        <span
          key={field.key}
          role={locked ? undefined : 'button'}
          tabIndex={locked ? undefined : 0}
          aria-label={valueText ? `${labelText}: ${valueText}` : labelText}
          className={clsx(`${compactFilterClassName}-tag-custom`, hashId)}
          data-testid={`compact-filter-tag-${field.key}${inAllPanel ? '-all' : ''}`}
          onClick={(event) =>
            handleTagClick(field, event.currentTarget, inAllPanel)
          }
          onKeyDown={(event) => {
            // 只响应标签自身按键：内部删除按钮的 Enter/Space 不能被
            // 拦截，否则键盘无法删除标签（默认激活被 preventDefault）
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              handleTagClick(field, event.currentTarget, inAllPanel);
            }
          }}
        >
          {custom}
        </span>
      );
    }
    return (
      <span
        key={field.key}
        role={locked ? undefined : 'button'}
        tabIndex={locked ? undefined : 0}
        aria-label={valueText ? `${labelText}: ${valueText}` : labelText}
        className={clsx(`${compactFilterClassName}-tag`, hashId, {
          [`${compactFilterClassName}-tag-active`]:
            !inAllPanel && panel?.mode === 'edit' && panel.key === field.key,
          [`${compactFilterClassName}-tag-disabled`]: isDisabled,
          [`${compactFilterClassName}-tag-readonly`]: isReadonly,
        })}
        style={{
          maxWidth:
            overflow === 'wrap' || inAllPanel
              ? `min(${tagMaxWidth}px, 100%)`
              : tagMaxWidth,
        }}
        data-testid={`compact-filter-tag-${field.key}${inAllPanel ? '-all' : ''}`}
        title={valueText ? `${labelText}: ${valueText}` : `${labelText}:`}
        onClick={(event) =>
          handleTagClick(field, event.currentTarget, inAllPanel)
        }
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleTagClick(field, event.currentTarget, inAllPanel);
          }
        }}
      >
        <span className={clsx(`${compactFilterClassName}-tag-text`, hashId)}>
          <span className={clsx(`${compactFilterClassName}-tag-label`, hashId)}>
            {field.label}:
          </span>
          {valueText ? ` ${valueText}` : ''}
        </span>
        <button
          type="button"
          className={clsx(`${compactFilterClassName}-tag-close`, hashId)}
          aria-label={`${intl.getMessage('form.compactFilter.clear', '清除')} ${labelText}`}
          data-testid={`compact-filter-tag-close-${field.key}${inAllPanel ? '-all' : ''}`}
          disabled={locked}
          onClick={(event) => {
            event.stopPropagation();
            if (panel?.mode === 'edit' && panel.key === field.key) {
              updatePanel(null);
              snapshotRef.current = null;
            }
            removeField(field);
          }}
        >
          <CloseOutlined />
        </button>
      </span>
    );
  };

  // 是否已有实际搜索条件：任一字段有非空值（空标签不算条件）。
  // 无条件时「查看全部」与清除全部图标都隐藏；尾部有未提交输入时，
  // 清除图标按 antd allowClear 直觉仍出现（点击清尾部输入并清除所有条件）。
  const hasConditions = fields.some(
    (field) => !isEmptyValue(getValueByPath(values, field.namePath)),
  );
  const showViewAll = overflow === 'scroll' && tagsOverflow && hasConditions;

  const renderPendingProp = () => {
    if (!pendingTextField) return null;
    return (
      <span
        ref={pendingPropRef}
        className={clsx(`${compactFilterClassName}-pending-prop`, hashId)}
        data-testid={`compact-filter-pending-${pendingTextField.key}`}
        onMouseDown={(event) => {
          event.preventDefault();
          tailRef.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          event.stopPropagation();
          tailRef.current?.focus({ preventScroll: true });
        }}
      >
        {pendingTextField.label}:
      </span>
    );
  };

  const isMenuPanel =
    panel?.mode === 'add' ||
    (panel?.mode === 'edit' && editingKind === 'single');
  const userPopoverStyles = popoverProps?.styles;
  // 菜单态（添加列表 / 单选列表）直接将 Popover container 内边距归零，
  // 由 &-menu 自身统一使用 paddingXXS（对齐 antd Select 下拉，兼容 wireframe 主题）。
  const panelPopoverStyles: PopoverProps['styles'] = !isMenuPanel
    ? userPopoverStyles
    : typeof userPopoverStyles === 'function'
      ? (info) => {
          const resolved = userPopoverStyles(info);
          return {
            ...resolved,
            container: {
              padding: 0,
              ...resolved?.container,
            },
          };
        }
      : {
          ...userPopoverStyles,
          container: {
            padding: 0,
            ...userPopoverStyles?.container,
          },
        };

  return (
    <div
      className={clsx(
        compactFilterClassName,
        hashId,
        `${compactFilterClassName}-${size}`,
      )}
      onKeyDown={(event) => {
        // 标签/面板内 Enter 只做本地编辑动作，不冒泡到 BaseForm 的
        // 通用回车提交（手动提交约定）；尾部回车由 onPressEnter 单独处理。
        if (event.key === 'Enter') event.stopPropagation();
      }}
    >
      <div
        className={clsx(`${compactFilterClassName}-box-wrap`, hashId)}
        ref={boxRef}
        onClick={(event) => {
          // 点击框内空白处（非标签/按钮/输入框）聚焦尾部添加区并弹出字段列表
          if (interactiveDisabled) return;
          const target = event.target;
          if (!(target instanceof Element)) return;
          // 面板/嵌套弹层虽是 Portal 渲染，React 事件仍会冒泡到这里：
          // 面板内点击（空白、多选行、日期单元格等）绝不能触发打开添加面板，
          // 否则当前选值面板会被 dismiss 掉让用户重新选择条件。
          if (
            target.closest(
              `button, input, textarea, .${compactFilterClassName}-tag, .${compactFilterClassName}-tag-custom, .${compactFilterClassName}-pending-prop, .${innerPopupClassName}, .${antdPrefixCls}-popover, [class*="-picker-dropdown"], [class*="-select-dropdown"], [class*="-cascader-dropdown"], [class*="-tree-select-dropdown"], [class*="-dropdown"]`,
            )
          ) {
            return;
          }
          tailRef.current?.focus();
          openAddPanel();
        }}
      >
        {/*
          框体直接使用 antd Input.Search（Space.Compact + Input affix wrapper
          + 右侧 enterButton 搜索按钮）：边框/高度/圆角/聚焦态/size/variant/
          status/disabled 全部走 antd Input 已有样式与 token。
          已选条件标签放在 prefix 中（支持横向滚动或换行），
          尾部即 Input 本身（添加区；新增文本字段时在其左侧显示「字段名:」前缀），
          清除走 allowClear 形态（CloseCircleFilled），scroll 溢出时「查看全部」
          图标位于清除按钮与搜索按钮之间。
        */}
        {(() => {
          // 输入框为无边框类 variant（含 ConfigProvider 全局/组件级配置）时，
          // 搜索按钮降级为文字按钮（与 antd 自带 enterButton 的处理一致）。
          // antd Button 的 variant 必须与 color 成对给出才生效，同时显式传
          // color="default" + variant 可避免被 ConfigProvider.button 覆盖。
          const resolvedVariant = effectiveVariant ?? variant;
          const textSearchButton =
            resolvedVariant === 'borderless' ||
            resolvedVariant === 'filled' ||
            resolvedVariant === 'underlined';
          const pendingPlaceholder = pendingTextField
            ? ((getFieldProps(pendingTextField.element)?.placeholder as
                string | undefined) ??
              `${intl.getMessage('tableForm.inputPlaceholder', '请输入')}${
                typeof pendingTextField.label === 'string'
                  ? pendingTextField.label
                  : pendingTextField.key
              }`)
            : undefined;
          // 补位清除按钮不受 disabled/readonly 影响照常渲染；antd 原生 allowClear
          // 图标在 disabled/readonly 下隐藏，此时 suffix 没有可见内容，不预留留白
          const hasWrapSuffix =
            overflow === 'wrap' &&
            showClear &&
            (hasConditions || !!keyword) &&
            (!showSearch || !keyword || !interactiveDisabled);
          const searchProps: React.ComponentProps<typeof Input.Search> = {
            ref: tailRef,
            className: clsx(
              `${compactFilterClassName}-search`,
              `${compactFilterClassName}-search-${overflow === 'wrap' ? 'wrap-mode' : overflow}`,
              hasWrapSuffix &&
                `${compactFilterClassName}-search-wrap-has-suffix`,
              overflow === 'wrap' &&
                pendingWrapBreak &&
                pendingTextField &&
                `${compactFilterClassName}-search-wrap-break-active`,
              activeFields.length > 0 &&
                `${compactFilterClassName}-search-has-tags`,
              hashId,
            ),
            size,
            variant,
            status,
            disabled,
            readOnly: readonly,
            value: keyword,
            placeholder:
              pendingPlaceholder ??
              placeholder ??
              intl.getMessage(
                'form.compactFilter.placeholder',
                '点击此处添加筛选条件',
              ),
            'aria-label': pendingTextField
              ? typeof pendingTextField.label === 'string'
                ? pendingTextField.label
                : pendingTextField.key
              : intl.getMessage('form.compactFilter.add', '添加筛选'),
            'aria-haspopup': 'listbox' as const,
            'aria-expanded': panel !== null,
            'aria-controls': panelId,
            'data-testid': 'compact-filter-add',
            prefix:
              activeFields.length || pendingTextField ? (
                <>
                  {activeFields.length ? (
                    <div
                      className={clsx(
                        `${compactFilterClassName}-tags-wrap`,
                        hashId,
                      )}
                    >
                      <div
                        className={clsx(
                          `${compactFilterClassName}-tags`,
                          `${compactFilterClassName}-tags-${overflow === 'wrap' ? 'wrap-mode' : overflow}`,
                          overflow === 'scroll' &&
                            scrollEdges.left &&
                            scrollEdges.right &&
                            `${compactFilterClassName}-tags-scroll-fade-both`,
                          overflow === 'scroll' &&
                            scrollEdges.left &&
                            !scrollEdges.right &&
                            `${compactFilterClassName}-tags-scroll-fade-left`,
                          overflow === 'scroll' &&
                            !scrollEdges.left &&
                            scrollEdges.right &&
                            `${compactFilterClassName}-tags-scroll-fade-right`,
                          hashId,
                        )}
                        ref={tagsRef}
                        onScroll={handleTagsScroll}
                      >
                        {activeFields.map((field) => renderChip(field))}
                      </div>
                      {overflow === 'scroll' && tagsOverflow ? (
                        // 自定义 overlay 滚动条：绝对定位贴底，hover 显示可拖拉，
                        // 不占布局，hover 前后组件高度/宽度不变。
                        <div
                          className={clsx(
                            `${compactFilterClassName}-scrollbar`,
                            scrollbarDragging &&
                              `${compactFilterClassName}-scrollbar-dragging`,
                            hashId,
                          )}
                          data-testid="compact-filter-scrollbar"
                          onPointerDown={handleScrollbarPointerDown}
                          onClick={(event) => event.stopPropagation()}
                        >
                          <div
                            className={clsx(
                              `${compactFilterClassName}-scrollbar-thumb`,
                              hashId,
                            )}
                            data-testid="compact-filter-scrollbar-thumb"
                            style={{
                              left: scrollThumb.left,
                              width: scrollThumb.width,
                            }}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                  {overflow === 'wrap' &&
                  pendingWrapBreak &&
                  pendingTextField ? (
                    <span
                      aria-hidden
                      className={clsx(
                        `${compactFilterClassName}-wrap-break`,
                        hashId,
                      )}
                      data-testid="compact-filter-wrap-break"
                    />
                  ) : null}
                  {renderPendingProp()}
                </>
              ) : undefined,
            suffix: (
              <>
                {showClear &&
                (hasConditions || keyword) &&
                (!showSearch || !keyword) ? (
                  // allowClear 图标仅在尾部有输入时由 antd 渲染；尾部为空但已有
                  // 条件时，用同款 clear-icon 形态补一个清除按钮，语义同为清除所有条件。
                  // 无条件时不渲染，清除图标隐藏；保持 Fragment 结构使 affix wrapper
                  // 稳定挂载，避免增删首个条件或首键输入时尾部 input 重挂载失焦。
                  <button
                    type="button"
                    className={clsx(
                      `${antdPrefixCls}-input-clear-icon`,
                      `${compactFilterClassName}-clear`,
                      hashId,
                    )}
                    title={resetText}
                    aria-label={resetText}
                    data-testid="compact-filter-clear"
                    disabled={interactiveDisabled}
                    onClick={handleClear}
                  >
                    <CloseCircleFilled />
                  </button>
                ) : null}
                {showViewAll ? (
                  <Popover
                    trigger={[]}
                    placement={
                      direction === 'rtl' ? 'bottomLeft' : 'bottomRight'
                    }
                    arrow={false}
                    destroyOnHidden
                    {...popoverProps}
                    open={allOpen}
                    onOpenChange={setAllOpen}
                    content={
                      <div
                        className={clsx(
                          `${compactFilterClassName}-all`,
                          hashId,
                        )}
                        data-testid="compact-filter-all-panel"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {activeFields.map((field) => renderChip(field, true))}
                      </div>
                    }
                  >
                    <button
                      ref={viewAllBtnRef}
                      type="button"
                      className={clsx(
                        `${compactFilterClassName}-icon-btn`,
                        hashId,
                      )}
                      title={intl.getMessage(
                        'form.compactFilter.expandAll',
                        '查看全部',
                      )}
                      aria-label={intl.getMessage(
                        'form.compactFilter.expandAll',
                        '查看全部',
                      )}
                      aria-haspopup="true"
                      aria-expanded={allOpen}
                      data-testid="compact-filter-view-all"
                      disabled={interactiveDisabled}
                      onClick={() => setAllOpen((open) => !open)}
                    >
                      <UnorderedListOutlined />
                    </button>
                  </Popover>
                ) : null}
              </>
            ),
            // 无条件且尾部无输入时不启用 allowClear，清除图标隐藏；
            // 尾部有输入时按 antd 直觉出现，点击清除所有条件。
            allowClear:
              showSearch && showClear && (hasConditions || keyword)
                ? {
                    clearIcon: (
                      <CloseCircleFilled
                        title={resetText}
                        aria-label={resetText}
                      />
                    ),
                  }
                : false,
            // 搜索按钮是带搜索 icon 的 antd 默认（描边）按钮，不用 Input.Search
            // 默认的主色实心形态：筛选不是页面最主要的动作，主色留给页面真正的主操作。
            // aria-label / title 直接挂在 Button 上以兼容 SSR；loading / disabled / size
            // 仍由 Input.Search 接管。
            enterButton: (
              <Button
                icon={searchIcon ?? <SearchOutlined />}
                color="default"
                variant={textSearchButton ? 'text' : 'outlined'}
                aria-label={searchText}
                title={searchText}
              />
            ),
            // antd 类型声明 loading 为 boolean，运行时透传给 Button，
            // 对象形态 { delay } 可正常生效，故此处放宽类型。
            loading: searchLoading as boolean,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              if (interactiveDisabled) return;
              setKeyword(event.target.value);
              if (event.target.value && panelRef.current?.mode === 'add') {
                closePanel('dismiss');
              }
            },
            onClick: openAddPanel,
            onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
              // 输入法组合期间不拦截 Backspace / ArrowDown / Escape，
              // 避免编辑预输入文字时误删前置标签或关闭前缀/面板。
              if (event.nativeEvent.isComposing || event.keyCode === 229) {
                return;
              }
              if (event.key === 'Backspace' && !interactiveDisabled) {
                if (!keyword) {
                  // 长按 Backspace 清空尾部输入后触发的重复 keydown 不继续误删前缀或已有标签
                  if (event.nativeEvent.repeat) return;
                  if (pendingTextKeyRef.current) {
                    event.preventDefault();
                    updatePendingTextKey(null);
                    return;
                  }
                  if (activeFields.length > 0) {
                    const lastField = activeFields[activeFields.length - 1];
                    if (!isFieldLocked(lastField)) {
                      event.preventDefault();
                      if (panelRef.current) closePanel('cancel');
                      removeField(lastField);
                    }
                    return;
                  }
                }
              }
              if (event.key === 'ArrowDown') {
                if (pendingTextKeyRef.current) return;
                // 键盘打开添加字段列表并聚焦第一个可选字段（aria-haspopup
                // 本身不提供交互行为，键盘用户此前无路可走）
                event.preventDefault();
                event.stopPropagation();
                openAddPanel();
                // Popover 内容异步挂载，短重试直到第一个可选字段出现
                let attempts = 0;
                const focusFirstField = () => {
                  // 只查当前实例面板（panelId 唯一），多实例面板同时打开时
                  // 不能把焦点移到另一个 CompactFilter 的字段上
                  const first = document
                    .getElementById(panelId)
                    ?.querySelector<HTMLButtonElement>(
                      'button:not([disabled])',
                    );
                  if (first) {
                    first.focus();
                  } else if (attempts < 10) {
                    attempts += 1;
                    window.setTimeout(focusFirstField, 30);
                  }
                };
                requestAnimationFrame(focusFirstField);
                return;
              }
              if (event.key === 'Escape') {
                if (
                  panelRef.current &&
                  hasOpenInnerDropdownRef.current(
                    document.getElementById(panelId),
                    event.target,
                  )
                ) {
                  return;
                }
                const handled = Boolean(
                  panelRef.current ||
                  allOpen ||
                  pendingTextKeyRef.current ||
                  keywordRef.current,
                );
                if (!handled) return;
                event.preventDefault();
                event.stopPropagation();
                event.nativeEvent.stopPropagation();
                updatePendingTextKey(null);
                setKeyword('');
                setAllOpen(false);
                closePanel('cancel');
              }
            },
            onPressEnter: (event: React.KeyboardEvent<HTMLInputElement>) => {
              // 输入法组合输入期间确认候选的 Enter 不落关键字/不查询。
              // compositionend 后 isComposing=false、keyCode=229 的 Enter，
              // antd Input.Search 仍会随后调用 onSearch，必须一并抑制，
              // 否则确认候选文字会变成提交（isKeyPressSubmit=false 亦然）。
              if (event.nativeEvent.isComposing || event.keyCode === 229) {
                if (!event.nativeEvent.isComposing && showSearch) {
                  suppressSearchRef.current = true;
                }
                return;
              }
              // 阻止 BaseForm 的回车提交，手动提交语义由 commitKeyword 决定
              event.preventDefault();
              event.stopPropagation();
              if (showSearch) suppressSearchRef.current = true;
              commitKeyword(keyword, false, isKeyPressSubmit);
            },
            onSearch: (
              value: string,
              _event?: unknown,
              info?: { source?: string },
            ) => {
              if (info?.source === 'clear') {
                // allowClear 清除：不只是清尾部输入，清除所有条件
                handleClear();
                return;
              }
              if (suppressSearchRef.current) {
                suppressSearchRef.current = false;
                return;
              }
              // 点击右侧搜索按钮：尾部有关键字时先落为标签，再一并查询
              closePanel('cancel');
              commitKeyword(value, true);
            },
          };
          return showSearch ? (
            <Input.Search {...searchProps} />
          ) : (
            <Input
              {...omit(searchProps, ['enterButton', 'loading', 'onSearch'])}
            />
          );
        })()}
        {/*
          面板锚点：定位到被点击的标签/尾部添加区下方，
          面板在字段列表与选值界面之间原地切换。
        */}
        <Popover
          trigger={[]}
          placement={
            placement ?? (direction === 'rtl' ? 'bottomRight' : 'bottomLeft')
          }
          arrow={false}
          destroyOnHidden
          {...popoverProps}
          styles={panelPopoverStyles}
          open={panel !== null}
          content={
            <FilterPanelContent
              panel={panel}
              panelId={panelId}
              innerPopupClassName={innerPopupClassName}
              compactFilterClassName={compactFilterClassName}
              hashId={hashId}
              intl={intl}
              antdLocale={antdLocale}
              interactiveDisabled={interactiveDisabled}
              inactiveFields={inactiveFields}
              editingField={editingField}
              editingKind={editingKind}
              values={values}
              checkedValues={checkedValues}
              setCheckedValues={setCheckedValues}
              textEditValue={textEditValue}
              setTextEditValue={setTextEditValue}
              textEditInputRef={textEditInputRef}
              rangeDraft={rangeDraft}
              rangeDraftRef={rangeDraftRef}
              updateRangeDraft={updateRangeDraft}
              rangeEditSession={rangeEditSession}
              rejectedEmptySides={rejectedEmptySides}
              isFieldLocked={isFieldLocked}
              stripInitialValue={stripInitialValue}
              onAddField={addField}
              onWriteValue={writeValue}
              onClosePanel={closePanel}
              onConfirmMultiple={confirmMultiple}
              onCommitTextEdit={commitTextEdit}
              onConfirmRange={confirmRange}
              onConfirmEditor={confirmEditor}
            />
          }
        >
          <span
            className={clsx(`${compactFilterClassName}-anchor`, hashId)}
            style={{ left: anchorLeft }}
          />
        </Popover>
      </div>
      {submitterNode ? (
        submitterOutside ? (
          <div className={clsx(`${compactFilterClassName}-submitter`, hashId)}>
            {submitterNode}
          </div>
        ) : (
          // submitter 隐藏挂载：仅借其 submit/reset 动作驱动右侧搜索按钮/
          // 清除按钮，走 BaseForm 原管线，不渲染带文字的查询/重置按钮。
          <div
            style={{ display: 'none' }}
            aria-hidden
            ref={(el) => {
              // inert 使隐藏区内可聚焦元素不可聚焦/不可交互（a11y）
              if (el) (el as HTMLElement & { inert?: boolean }).inert = true;
            }}
          >
            {submitterNode}
          </div>
        )
      ) : null}
      {/*
        未在选值面板中渲染的字段隐藏挂载，保证字段注册到 form store：
        否则仅以标签展示的字段（如 initialValues 带入）提交时会丢值，
        transform/convertValue 管线也需要字段实例存在。
      */}
      <div
        style={{ display: 'none' }}
        aria-hidden
        data-testid="compact-filter-hidden-fields"
        ref={(el) => {
          if (el) (el as HTMLElement & { inert?: boolean }).inert = true;
        }}
      >
        {fields
          .filter(
            (field) =>
              !(
                panel?.mode === 'edit' &&
                panel.key === field.key &&
                ((editingKind === 'range' &&
                  !isBuiltinRangeType(field.valueType)) ||
                  editingKind === 'generic')
              ),
          )
          .map((field) => (
            <React.Fragment key={field.key}>
              {React.cloneElement(field.element, stripInitialValue(field, {}))}
            </React.Fragment>
          ))}
      </div>
    </div>
  );
};

function CompactFilterComponent<T = Record<string, unknown>>(
  props: CompactFilterProps<T>,
): React.JSX.Element {
  const {
    size,
    className,
    rootClassName,
    defaultActiveFields,
    overflow = 'scroll',
    placeholder,
    variant,
    status,
    disabled,
    readonly,
    loading,
    autoFocusFirstInput = false,
    ignoreRules,
    searchText,
    resetText,
    tagMaxWidth = 320,
    placement,
    popoverProps,
    tagRender,
    initialValues,
    onValuesChange,
    onFinish,
    onReset,
    onClear,
    submitter,
    form: userForm,
    formRef: userFormRef,
    preserve = true,
    omitNil = true,
    isKeyPressSubmit = true,
    syncToUrl,
    extraUrlParams,
    ...rest
  } = props;
  const intl = useIntl();
  const {
    getPrefixCls,
    variant: contextVariant,
    inputSearch: contextInputSearch,
    input: contextInput,
  } = useContext(ConfigProvider.ConfigContext);
  const { componentSize, componentDisabled } = ConfigProvider.useConfig();
  const mergedSize = size ?? componentSize;
  const mergedDisabled = disabled ?? componentDisabled;
  const inputVariant =
    variant ?? contextInputSearch?.variant ?? contextInput?.variant;
  const effectiveVariant = inputVariant ?? contextVariant;
  const prefixCls = getPrefixCls('pro-form');
  const antdPrefixCls = getPrefixCls();
  const compactFilterClassName = `${prefixCls}-compact-filter`;
  const { wrapSSR, hashId } = useStyle(compactFilterClassName);

  const [resetSignal, setResetSignal] = useState(0);
  const [clearSignal, setClearSignal] = useState(0);
  const [externalResetSignal, setExternalResetSignal] = useState<{
    count: number;
    paths?: (string | number)[][];
  }>({ count: 0 });
  const formRef = useRef<ProFormInstance<T>>();
  const submitterActionsRef = useRef<{
    submit: () => void;
    reset: () => void;
  } | null>(null);
  /** 最近一次已通知用户的 allValues（transform 后），用于去重 generic 面板确认 */
  const lastNotifiedAllRef = useRef<unknown>(undefined);
  const [, setUrlSearch] = useUrlSearchParams({}, { disabled: !syncToUrl });

  // 字段级 initialValue（顶层或 formItemProps，formItemProps 优先）：
  // 首次挂载后被剥离以防清除后重挂载复活，resetFields 因此恢复不到，
  // 所有 reset 入口（submitter 重置、外部 formRef.resetFields、ProTable
  // resetAll）都靠这里补齐恢复。
  const fieldInitialValuesRef = useRef<
    { namePath: (string | number)[]; value: unknown }[]
  >([]);
  fieldInitialValuesRef.current = collectFields(
    React.Children.toArray(props.children as React.ReactNode),
  )
    .map((field) => ({
      namePath: field.namePath,
      // formItemProps 只要声明了 initialValue 属性就以它为准（显式
      // null/undefined 也覆盖顶层，与字段壳层合并顺序一致），不能用
      // ?? 按值是否 nullish 选择来源
      value:
        field.element.props.formItemProps &&
        'initialValue' in field.element.props.formItemProps
          ? field.element.props.formItemProps.initialValue
          : field.element.props.initialValue,
    }))
    .filter((item) => item.value !== undefined);
  const restoreFieldInitialValues = useCallback(
    (
      instance: {
        setFieldsValue: (values: never) => void;
        getFieldsValue: (nameList: true) => Record<string, unknown>;
        setFields?: (fields: never) => void;
      },
      nameList?: ((string | number) | (string | number)[])[],
    ) => {
      // resetFields 的 nameList 元素是 NamePath（单个 key 或路径数组）。
      // 区分未传（恢复全部）与空列表（不恢复任何字段，与原生一致）
      const paths =
        nameList === undefined
          ? undefined
          : nameList.map((item) => (Array.isArray(item) ? item : [item]));
      // 以 resetFields 恢复后的 store 为准：表单级 initialValues、
      // request/URL 回填的初值都已恢复进 store，不覆盖
      const storeValues = instance.getFieldsValue(true);
      const restored: (string | number)[][] = [];
      fieldInitialValuesRef.current.forEach(({ namePath, value }) => {
        if (
          paths &&
          !paths.some((path) => {
            // 父路径重置（resetFields(['user'])）也要恢复嵌套字段初值；
            // 路径任一方向为另一方前缀即视为命中
            const minLength = Math.min(path.length, namePath.length);
            return path
              .slice(0, minLength)
              .every((key, index) => key === namePath[index]);
          })
        ) {
          return;
        }
        if (getValueByPath(storeValues, namePath) !== undefined) {
          return;
        }
        instance.setFieldsValue(buildNestedValue(namePath, value) as never);
        restored.push(namePath);
      });
      // setFieldsValue 写回会把字段标为 touched，恢复原生 reset 的
      // untouched 状态（只恢复本次补齐的字段）
      if (restored.length) {
        instance.setFields?.(
          restored.map((name) => ({ name, touched: false })) as never,
        );
      }
    },
    [],
  );
  // 给实例的 resetFields 包一层恢复字段 initialValue。外部 form 实例
  // （form prop）与 formRef 实例都覆盖；同一实例被多处引用时计数，
  // 全部撤销后恢复原方法，避免卸载后旧闭包继续作用于复用的实例。
  const patchResetFields = useCallback(
    (instance: unknown) => {
      const target = instance as
        | (Record<symbol, unknown> & {
            resetFields?: (
              nameList?: ((string | number) | (string | number)[])[],
            ) => void;
            setFieldsValue: (values: never) => void;
            getFieldsValue: (nameList: true) => Record<string, unknown>;
            setFields?: (fields: never) => void;
          })
        | null
        | undefined;
      if (!target?.resetFields) return undefined;
      type PatchState = {
        count: number;
        original: NonNullable<typeof target.resetFields>;
        wrapper: NonNullable<typeof target.resetFields>;
      };
      let state = target[compactFilterResetPatched] as PatchState | undefined;
      if (!state) {
        const original = target.resetFields.bind(target);
        const wrapper: PatchState['wrapper'] = (nameList) => {
          original(nameList);
          restoreFieldInitialValues(target, nameList);
          // 通知容器更新取消基线，并携带本次重置字段范围：
          // 未传 nameList 为全部，空列表不命中任何编辑字段
          setExternalResetSignal((signal) => ({
            count: signal.count + 1,
            paths:
              nameList === undefined
                ? undefined
                : nameList.map((item) => (Array.isArray(item) ? item : [item])),
          }));
        };
        state = { count: 0, original, wrapper };
        target[compactFilterResetPatched] = state;
        target.resetFields = wrapper;
      }
      state.count += 1;
      const ownedState = state;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        ownedState.count -= 1;
        if (ownedState.count > 0) return;
        // 仅当 resetFields 仍是本包装时才恢复，避免覆盖他人包装
        if (target.resetFields === ownedState.wrapper) {
          target.resetFields = ownedState.original;
        }
        if (target[compactFilterResetPatched] === ownedState) {
          delete target[compactFilterResetPatched];
        }
      };
    },
    [restoreFieldInitialValues],
  );
  useEffect(() => patchResetFields(userForm), [userForm, patchResetFields]);

  // 回调 ref 转发：BaseForm 替换内部实例时会再次调用 ref，外部 formRef
  // 必须随之更新；useImperativeHandle([]) 只捕获首次实例，写法脆弱。
  const unpatchFormRefRef = useRef<(() => void) | undefined>(undefined);
  const mergedFormRef = useCallback(
    (instance: ProFormInstance<T> | null) => {
      formRef.current = instance ?? undefined;
      unpatchFormRefRef.current?.();
      unpatchFormRefRef.current = patchResetFields(instance);
      if (typeof userFormRef === 'function') {
        (userFormRef as (value: ProFormInstance<T> | null) => void)(instance);
      } else if (userFormRef && typeof userFormRef === 'object') {
        (
          userFormRef as React.MutableRefObject<ProFormInstance<T> | undefined>
        ).current = instance ?? undefined;
      }
    },
    [userFormRef, patchResetFields],
  );

  const submitterProps: SubmitterProps =
    typeof submitter === 'boolean' || !submitter ? {} : submitter;
  const hasCustomSubmitterRender = typeof submitterProps.render === 'function';
  const submitterRenderFalse = submitterProps.render === false;
  const showSearch =
    submitter !== false &&
    !submitterRenderFalse &&
    submitterProps.submitButtonProps !== false;
  const showClear =
    submitter !== false &&
    !submitterRenderFalse &&
    submitterProps.resetButtonProps !== false;
  // 保留 loading 对象形态的 delay；submitButtonProps.loading 显式配置优先，
  // 否则用顶层 loading。BaseForm 的布尔提交锁单独以 !!loading 计算。
  const searchLoading: boolean | { delay?: number } =
    typeof submitterProps.submitButtonProps === 'object' &&
    submitterProps.submitButtonProps?.loading !== undefined
      ? submitterProps.submitButtonProps.loading
      : loading || false;

  const resolvedSearchText =
    searchText ||
    (typeof submitterProps.searchConfig?.submitText === 'string'
      ? submitterProps.searchConfig.submitText
      : undefined) ||
    intl.getMessage('tableForm.search', '查询');
  // 清除按钮提示默认「清除」；submitter 重置按钮（自定义 render 时）仍为「重置」，
  // 两者语义不同：清除清空所有条件，重置恢复初始条件。
  const resolvedResetText =
    resetText ||
    (typeof submitterProps.searchConfig?.resetText === 'string'
      ? submitterProps.searchConfig.resetText
      : undefined) ||
    intl.getMessage('form.compactFilter.clear', '清除');
  const submitterResetText =
    resetText ||
    (typeof submitterProps.searchConfig?.resetText === 'string'
      ? submitterProps.searchConfig.resetText
      : undefined) ||
    intl.getMessage('tableForm.reset', '重置');

  /**
   * 合成 onValuesChange：标签增删/单选/多选/文本走 setFieldsValue，
   * antd 不触发 onValuesChange，这里统一按 BaseForm 口径
   * （transform/dateFormatter 后）合成 (changedValues, allValues) 通知；
   * generic/range 面板内编辑已由 BaseForm 通知过、确认时值未再变则去重；
   * 取消回滚时 allValues 与最近通知不同，发出纠正通知。
   */
  const emitFieldChange = (field: FieldMeta) => {
    if (!onValuesChange) return;
    const form = formRef.current;
    if (!form?.getFieldsFormatValue) return;
    // 与 BaseForm 原生 onValuesChange 一致：omitNil 时空值不执行 transform
    // （transform 可能假设非空，如 v.join(',')，对 undefined 执行会抛错）；
    // 空键仍保留在通知中，删除动作可被感知。
    const allValues = form.getFieldsFormatValue(true, false, !omitNil);
    if (isDeepEqualReact(lastNotifiedAllRef.current, allValues)) return;
    const changedValues = form.getFieldFormatValueObject
      ? (
          form.getFieldFormatValueObject as (
            namePath: (string | number)[],
            omitNil?: boolean,
            transformNil?: boolean,
          ) => unknown
        )(field.namePath, false, !omitNil)
      : buildNestedValue(
          field.namePath,
          form.getFieldValue(field.namePath as never),
        );
    lastNotifiedAllRef.current = allValues;
    onValuesChange(changedValues as Partial<T>, allValues as T);
  };

  /**
   * 清除所有条件：按字段清单逐个清值，并清掉 store/initialValues/
   * 外部 setFieldsValue/transform 改名产生的残留键与 syncToUrl 参数，
   * 统一以空条件通知 onValuesChange 与 onReset（不走 submitter reset
   * 管线，避免 resetFields 把初始值恢复并写回 URL）。
   */
  const performClear = (fieldNamePaths: (string | number)[][]) => {
    const form = formRef.current;
    const storeValues =
      (form?.getFieldsValue(true) as Record<string, unknown>) || {};
    // 清除前取 transform 后键名仅为清理 URL 残留，空值不执行 transform，
    // 否则已注册的空 transform 字段会让清除直接抛错、onReset 不执行。
    const transformedValues =
      (form?.getFieldsFormatValue?.(true, false, false) as Record<
        string,
        unknown
      >) || {};
    const rootKeys = new Set<string>([
      ...Object.keys(storeValues),
      ...Object.keys(
        (initialValues as Record<string, unknown> | undefined) || {},
      ),
      ...fieldNamePaths.map((path) => String(path[0])),
    ]);
    const urlKeys = new Set<string>([
      ...rootKeys,
      ...Object.keys(transformedValues),
    ]);
    if (form) {
      form.setFieldsValue(
        Object.fromEntries(
          [...rootKeys].map((key) => [key, undefined]),
        ) as Partial<T>,
      );
      fieldNamePaths.forEach((path) => {
        form.setFieldsValue(buildNestedValue(path, undefined) as Partial<T>);
      });
    }
    if (syncToUrl) {
      const params: Record<string, unknown> = { ...extraUrlParams };
      urlKeys.forEach((key) => {
        if (!(key in (extraUrlParams || {}))) params[key] = undefined;
      });
      setUrlSearch(genUrlSyncParams(syncToUrl, params, 'set'));
    }
    setClearSignal((signal) => signal + 1);
    if (onValuesChange) {
      const changedValues = Object.fromEntries(
        [...urlKeys].map((key) => [key, undefined]),
      );
      lastNotifiedAllRef.current = {};
      onValuesChange(changedValues as Partial<T>, {} as T);
    }
    // 清除已清空 store/标签，空条件通知必须发出：用户 onClear/
    // submitter.onReset 抛错时先完成通知再上抛，否则表格侧清除标记
    // （clearPendingRef）残留，下一次普通重置会误读 isClear 跳过校验
    let callbackError: unknown;
    try {
      onClear?.();
      submitterProps.onReset?.({});
    } catch (error) {
      callbackError = error;
    }
    onReset?.({} as T);
    if (callbackError) throw callbackError;
  };

  const handleResetValues = (resetValues: T) => {
    // submitter 重置恢复初始条件，标签以 store 实际值为准（resetSignal）。
    // resetFields 已被 patch 恢复字段 initialValue；这里再兜底补齐一次，
    // 然后从恢复后的 store 重新生成格式化结果，避免嵌套字段浅合并覆盖、
    // 以及后补值绕过 transform/dateFormatter。
    const form = formRef.current;
    if (form) {
      restoreFieldInitialValues(form);
    }
    const formattedResetValues =
      (form?.getFieldsFormatValue?.() as T | undefined) ?? resetValues;
    lastNotifiedAllRef.current = undefined;
    setResetSignal((signal) => signal + 1);
    onReset?.(formattedResetValues);
  };

  // 默认形态：拦截 submitter 渲染，捕获 submit/reset 动作给框内图标，
  // 不渲染带文字按钮；用户自定义 render 时保留其框外渲染，图标走兜底动作；
  // render:false 时 honor：不渲染 submitter，框内搜索/清除按钮一并隐藏。
  const baseSubmitter =
    submitter === false
      ? false
      : {
          ...submitterProps,
          searchConfig: {
            submitText: resolvedSearchText,
            resetText: submitterResetText,
            ...submitterProps.searchConfig,
          },
          render: submitterRenderFalse
            ? false
            : hasCustomSubmitterRender
              ? submitterProps.render
              : (renderProps: { submit: () => void; reset: () => void }) => {
                  submitterActionsRef.current = {
                    submit: renderProps.submit,
                    reset: renderProps.reset,
                  };
                  return false;
                },
        };

  return wrapSSR(
    <BaseForm
      size={size}
      disabled={disabled}
      readonly={readonly}
      loading={!!loading}
      autoFocusFirstInput={false}
      syncToUrl={syncToUrl}
      extraUrlParams={extraUrlParams}
      className={className}
      rootClassName={clsx(
        `${compactFilterClassName}-form`,
        hashId,
        rootClassName,
      )}
      formComponentType="CompactFilter"
      initialValues={initialValues}
      form={userForm}
      preserve={preserve}
      omitNil={omitNil}
      isKeyPressSubmit={isKeyPressSubmit}
      formRef={mergedFormRef as never}
      submitter={baseSubmitter}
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
      {...omit(
        { ...rest } as typeof rest & Record<string, unknown>,
        [
          'labelWidth',
          'layout',
          'labelCol',
          'wrapperCol',
          'optionRender',
          'hiddenNum',
          'collapse',
          'collapseLabel',
          'footerRender',
          'defaultCollapsed',
          'defaultColsNumber',
          'defaultFormItemsNumber',
          'span',
          'split',
          'searchGutter',
          'showHiddenNum',
          'submitterColSpanProps',
          'containerStyle',
          'collapsed',
          'onCollapse',
          'collapseRender',
          'filterType',
        ] as (keyof typeof rest)[],
      )}
      onFinish={async (formData: T) => onFinish?.(formData)}
      onReset={handleResetValues}
      onValuesChange={(changedValues, allValues) => {
        // generic/range 面板内控件的真实编辑由 BaseForm 转发（已 transform）
        lastNotifiedAllRef.current = allValues;
        onValuesChange?.(changedValues, allValues);
      }}
      contentRender={(items, renderSubmitter, form) => {
        const applyIgnoreRules = (node: React.ReactNode): React.ReactNode => {
          if (!ignoreRules || !React.isValidElement(node)) return node;
          const element = node as FilterElement;
          if (
            element.type === React.Fragment ||
            (element.type as { displayName?: string })?.displayName ===
              'ProForm-Group'
          ) {
            return React.cloneElement(element, {
              children: React.Children.map(
                element.props.children,
                applyIgnoreRules,
              ),
            } as Partial<FilterElement['props']>);
          }
          return React.cloneElement(element, {
            formItemProps: {
              ...element.props.formItemProps,
              rules: [],
            },
          });
        };
        const filterItems = items?.map(applyIgnoreRules);
        return (
          <CompactFilterContainer
            prefixCls={prefixCls}
            antdPrefixCls={antdPrefixCls}
            hashId={hashId}
            items={filterItems || []}
            size={mergedSize}
            variant={inputVariant}
            effectiveVariant={effectiveVariant}
            searchIcon={contextInputSearch?.searchIcon}
            status={status}
            disabled={mergedDisabled}
            readonly={readonly}
            overflow={overflow}
            placeholder={placeholder}
            defaultActiveFields={defaultActiveFields}
            initialValues={initialValues as Record<string, unknown> | undefined}
            form={form}
            searchText={resolvedSearchText}
            autoFocusFirstInput={autoFocusFirstInput}
            placement={placement}
            popoverProps={popoverProps}
            tagRender={tagRender}
            tagMaxWidth={tagMaxWidth}
            resetText={resolvedResetText}
            showSearch={showSearch}
            showClear={showClear}
            searchLoading={searchLoading}
            isKeyPressSubmit={isKeyPressSubmit}
            preserve={preserve}
            formItemPreserve={
              (rest as { formItemProps?: { preserve?: boolean } }).formItemProps
                ?.preserve
            }
            submitterNode={renderSubmitter}
            submitterOutside={hasCustomSubmitterRender}
            resetSignal={resetSignal}
            clearSignal={clearSignal}
            externalResetSignal={externalResetSignal}
            onSearch={() => {
              if (submitterActionsRef.current) {
                submitterActionsRef.current.submit();
              } else {
                form.submit();
                submitterProps.onSubmit?.();
              }
            }}
            onClear={performClear}
            onFieldChange={(field) => {
              emitFieldChange(field);
            }}
          />
        );
      }}
    />,
  );
}

type CompactFilterType = typeof CompactFilterComponent &
  typeof compactFilterFieldComponents;
const CompactFilter = CompactFilterComponent as CompactFilterType;
Object.assign(CompactFilter, compactFilterFieldComponents);
(CompactFilter as { displayName?: string }).displayName = 'CompactFilter';

export { CompactFilter };
export default CompactFilter;
