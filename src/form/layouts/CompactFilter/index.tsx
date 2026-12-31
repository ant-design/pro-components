import {
  CloseCircleFilled,
  CloseOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { omit } from '@rc-component/util';
import type { FormInstance, FormProps, InputRef, PopoverProps } from 'antd';
import { Button, Checkbox, ConfigProvider, Form, Input, Popover } from 'antd';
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
import type { CommonFormProps, ProFormInstance } from '../../BaseForm';
import { BaseForm } from '../../BaseForm';
import type { SubmitterProps } from '../../BaseForm/Submitter';
import { genUrlSyncParams } from '../../BaseForm/useUrlSync';
import { compactFilterFieldComponents } from './compactFilterFieldComponents';
import { useStyle } from './style';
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
  getFieldOptions,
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
   * @description `scroll` 单行横向滚动（溢出时右端出现「查看全部」图标）；`wrap` 换行展示。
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
   * @description 右侧搜索按钮为 antd Input.Search 默认 enterButton（自带搜索 icon，不自定义），此文案用作该按钮的 aria-label/title，并作为自定义 submitter.render 中提交按钮的文本。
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
   * @name 自定义标签渲染
   * @description 返回 false 时使用默认标签。disabled/readonly 时 closable 为 false，onClose 不生效。
   */
  /**
   * @name 清除所有条件时的回调
   * @description 点击框内清除按钮（清除全部条件，包括初始条件）时触发，先于 onReset({})；与 submitter 重置恢复初始条件是两种语义，ProTable 据此区分清除与重置（清除不走必填校验）。
   */
  onClear?: () => void;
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

type PanelState = { mode: 'add' } | { mode: 'edit'; key: string } | null;

const CompactFilterContainer: React.FC<{
  items: React.ReactNode[];
  prefixCls: string;
  antdPrefixCls: string;
  size?: SizeType;
  variant?: 'outlined' | 'filled' | 'borderless' | 'underlined';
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
    size = 'middle',
    variant,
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
  const { wrapSSR, hashId } = useStyle(compactFilterClassName);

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
  const [inlineEdit, setInlineEdit] = useState<{
    key: string;
    value: string;
  } | null>(null);
  const [checkedValues, setCheckedValues] = useState<unknown[]>([]);
  const [tagsOverflow, setTagsOverflow] = useState(false);
  // 自定义 overlay 滚动条 thumb 的位置/宽度（px，相对标签区宽度）；
  // 拖拉中强制显示，避免指针移出框体时消失。
  const [scrollThumb, setScrollThumb] = useState({ left: 0, width: 0 });
  const [scrollbarDragging, setScrollbarDragging] = useState(false);
  const scrollbarCleanupRef = useRef<(() => void) | null>(null);
  // 卸载时清理拖拽的 window 监听与 body class，避免泄漏
  useEffect(
    () => () => {
      scrollbarCleanupRef.current?.();
    },
    [],
  );
  /** 本次通过添加区新插入、尚未确认取值的空标签，放弃编辑时移除 */
  const pendingNewKeyRef = useRef<string | null>(null);
  /** 范围/通用面板打开时的值快照，取消时回滚 */
  const snapshotRef = useRef<{
    key: string;
    value: unknown;
    openingSelect?: boolean;
  } | null>(null);
  const inlineEditRef = useRef(inlineEdit);
  inlineEditRef.current = inlineEdit;

  const boxRef = useRef<HTMLDivElement>(null);
  const tagsRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<InputRef>(null);
  const prevActiveCountRef = useRef(activeKeys.length);
  /** 标签区当前是否贴在尾部：贴尾时内容变宽/容器变窄都重新滚到尾部，
   * 保证最后一个标签完整可见；用户手动拖离尾部后不再强行拉回。 */
  const atTailRef = useRef(true);
  // 同步 overlay 滚动条 thumb：宽度按 clientWidth/scrollWidth 比例，
  // 位置按 scrollLeft 在可滚动距离中的占比。
  const updateScrollThumb = () => {
    const el = tagsRef.current;
    if (!el) return;
    const { scrollWidth, clientWidth, scrollLeft } = el;
    if (scrollWidth <= clientWidth + 1) {
      setScrollThumb((prev) =>
        prev.width === 0 ? prev : { left: 0, width: 0 },
      );
      return;
    }
    const width = Math.max(
      24,
      Math.round((clientWidth * clientWidth) / scrollWidth),
    );
    const maxScroll = scrollWidth - clientWidth;
    const left = Math.round(
      (Math.min(Math.max(scrollLeft, 0), maxScroll) / maxScroll) *
        (clientWidth - width),
    );
    setScrollThumb((prev) =>
      prev.left === left && prev.width === width ? prev : { left, width },
    );
  };
  const scrollTagsToTail = () => {
    const el = tagsRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
      updateScrollThumb();
    }
  };
  const scheduleScrollTagsToTail = () => {
    // 新增标签的文案回填、suffix 图标出现都会在首帧之后改变可滚动宽度，
    // 只在 effect 当帧滚一次距离不够，最后一个标签会被截断；
    // 布局稳定后再校正两次，scrollLeft 赋值会被浏览器钳制到最大值。
    requestAnimationFrame(() => {
      requestAnimationFrame(scrollTagsToTail);
    });
    window.setTimeout(scrollTagsToTail, 80);
  };
  // 拖拉 overlay 滚动条：thumb 上按下后跟随指针换算 scrollLeft；
  // 点轨道空白处跳到对应位置。指针事件不冒泡到框体，避免打开添加面板。
  const handleScrollbarPointerDown = (
    event: React.PointerEvent<HTMLDivElement>,
  ) => {
    const el = tagsRef.current;
    if (!el || disabled) return;
    event.preventDefault();
    event.stopPropagation();
    const track = event.currentTarget;
    const trackRect = track.getBoundingClientRect();
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const thumbWidth = scrollThumb.width || 24;
    const travel = Math.max(1, trackRect.width - thumbWidth);
    const isThumb = (event.target as HTMLElement).closest(
      `[data-testid="compact-filter-scrollbar-thumb"]`,
    );
    if (!isThumb) {
      // 点轨道：thumb 中心跳到点击处
      const ratio = (event.clientX - trackRect.left - thumbWidth / 2) / travel;
      el.scrollLeft = Math.min(Math.max(ratio, 0), 1) * maxScroll;
    }
    const startX = event.clientX;
    const startScrollLeft = el.scrollLeft;
    const draggingBodyClassName = `${compactFilterClassName}-scrollbar-dragging-body`;
    setScrollbarDragging(true);
    // drag 开始后把 grabbing 光标提升到 body：指针移出滚动条/框体时，
    // 不再依赖 thumb 的 :active/:hover，仍全程保持抓手样式，松开才恢复。
    document.body.classList.add(draggingBodyClassName);
    const onMove = (moveEvent: PointerEvent) => {
      el.scrollLeft =
        startScrollLeft + ((moveEvent.clientX - startX) / travel) * maxScroll;
    };
    const onUp = () => {
      setScrollbarDragging(false);
      document.body.classList.remove(draggingBodyClassName);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      scrollbarCleanupRef.current = null;
    };
    scrollbarCleanupRef.current = onUp;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const activeFields = activeKeys
    .map((key) => fieldMap.get(key))
    .filter((field): field is FieldMeta => !!field);
  const inactiveFields = fields.filter(
    (field) => !activeKeys.includes(field.key),
  );
  const editingField =
    panel?.mode === 'edit' ? fieldMap.get(panel.key) : undefined;
  const editingKind = editingField ? kindMap.get(editingField.key) : undefined;

  // 同一次点击的捕获或冒泡阶段都可能更新表单。在隐藏字段卸载前读最新值，
  // 若 preserve=false 导致卸载时丢值，仅在面板打开时恢复一次。
  const openingValue =
    editingField && snapshotRef.current?.openingSelect
      ? form.getFieldValue(editingField.namePath)
      : undefined;
  useIsomorphicLayoutEffect(() => {
    const snapshot = snapshotRef.current;
    if (
      !editingField ||
      !snapshot?.openingSelect ||
      snapshot.key !== editingField.key
    )
      return;
    snapshotRef.current = { key: snapshot.key, value: openingValue };
    if (
      !isDeepEqualReact(form.getFieldValue(editingField.namePath), openingValue)
    ) {
      form.setFieldValue(editingField.namePath, openingValue);
    }
  }, [editingField, form, openingValue]);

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
    setInlineEdit(null);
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
    setInlineEdit(null);
    setKeyword('');
    pendingNewKeyRef.current = null;
    snapshotRef.current = null;
  }, [clearSignal]);

  // 面板打开期间外部 resetFields 命中当前编辑字段：取消基线更新为
  // 重置后的 store 值——既不能把重置前快照写回，重置后再编辑取消
  // 也要能回滚到重置值；多选勾选同步为重置后的 store 值。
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
        value: form.getFieldValue(field.namePath),
      };
    }
    if (kindMap.get(field.key) === 'multiple') {
      const value = form.getFieldValue(field.namePath);
      setCheckedValues(Array.isArray(value) ? value : []);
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
        } else if (
          !wasEmpty &&
          isEmpty &&
          next.includes(field.key) &&
          !(defaultActiveFields || []).includes(field.key) &&
          pendingNewKeyRef.current !== field.key &&
          inlineEditRef.current?.key !== field.key &&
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

  // 搜索按钮 aria-label/title 用 searchText（enterButton 为 antd 默认形态）
  useEffect(() => {
    const btn = boxRef.current?.querySelector(
      `.${antdPrefixCls}-input-search-btn`,
    );
    if (btn) {
      btn.setAttribute('aria-label', searchText);
      btn.setAttribute('title', searchText);
    }
  });

  // autoFocusFirstInput 只聚焦尾部添加区，绝不聚焦隐藏挂载字段
  const autoFocusedRef = useRef(false);
  useEffect(() => {
    if (!autoFocusFirstInput || autoFocusedRef.current) return;
    autoFocusedRef.current = true;
    tailRef.current?.focus({ preventScroll: true });
  }, [autoFocusFirstInput]);

  // 标签溢出检测：决定「查看全部」图标是否出现（DevUI 仅溢出时展示）
  useEffect(() => {
    const measure = () => {
      const el = tagsRef.current;
      if (!el) return;
      setTagsOverflow(el.scrollWidth > el.clientWidth + 1);
      updateScrollThumb();
      if (atTailRef.current) scheduleScrollTagsToTail();
    };
    measure();
    window.addEventListener('resize', measure);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined' && tagsRef.current) {
      observer = new ResizeObserver(measure);
      observer.observe(tagsRef.current);
    }
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [activeKeys, values, overflow]);

  // 自动滚动到尾部（DevUI toggleScrollToTail）：初始渲染、新增标签时强制贴尾；
  // 标签文案回填变宽、清除/查看全部图标出现使容器变窄时，只要此前贴在尾部
  // 就重新滚到最大距离，确保最后一个筛选项完整显示。
  useEffect(() => {
    if (activeKeys.length > prevActiveCountRef.current) {
      atTailRef.current = true;
    }
    prevActiveCountRef.current = activeKeys.length;
    if (atTailRef.current) scheduleScrollTagsToTail();
    // scheduleScrollTagsToTail 仅操作 DOM ref，无需列入依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKeys, values, keyword, tagsOverflow]);

  const anchorToElement = (el: HTMLElement | null) => {
    const box = boxRef.current;
    if (!box || !el) return;
    const boxRect = box.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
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
    setActiveKeys((keys) => keys.filter((key) => key !== field.key));
    if (inlineEditRef.current?.key === field.key) setInlineEdit(null);
    if (pendingNewKeyRef.current === field.key) {
      pendingNewKeyRef.current = null;
    }
    form.setFieldsValue(buildNestedValue(field.namePath, undefined));
    onFieldChange(field, undefined, true);
  };

  /**
   * 关闭面板。cancel/dismiss 时：多选不回填；范围/通用回滚到打开时快照；
   * 本次新插入的空标签直接移除（DevUI 放弃添加不留空标签）。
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
          form.setFieldsValue(buildNestedValue(field.namePath, snapshot.value));
          onFieldChange(field, snapshot.value, snapshot.value === undefined);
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
    updatePanel(null);
  };
  const closePanelRef = useRef(closePanel);
  closePanelRef.current = closePanel;

  // Esc 关闭面板（等同取消）与查看全部浮层
  useEffect(() => {
    if (!panel && !allOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (panelRef.current) closePanelRef.current('cancel');
        setAllOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [panel, allOpen]);

  // 面板打开后切 disabled/readonly：立即关闭面板与查看全部浮层
  useEffect(() => {
    if (!interactiveDisabled) return;
    if (panelRef.current) closePanelRef.current('cancel');
    setAllOpen(false);
    setInlineEdit(null);
  }, [interactiveDisabled]);

  // 面板外部点击关闭：Popover 不用 trigger="click" 的 outside dismiss——
  // 面板内嵌套弹层（日期/下拉选择器）渲染在 body 中，会被 rc-trigger
  // 当成外部点击误关面板（如 dateRange 选一个日期就关闭）。
  // 改为自有判定：点击在框体、面板本身或嵌套弹层内都不关闭，
  // 只有真正点到组件外部才 dismiss。
  useEffect(() => {
    if (!panel && !allOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (boxRef.current?.contains(target)) return;
      if (
        target.closest(
          `.${antdPrefixCls}-popover, [class*="-picker-dropdown"], [class*="-select-dropdown"], [class*="-cascader-dropdown"], [class*="-tree-select-dropdown"], [class*="-dropdown"]`,
        )
      ) {
        return;
      }
      if (panelRef.current) closePanelRef.current('dismiss');
      setAllOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [panel, allOpen]);

  const startInlineEdit = (field: FieldMeta) => {
    const current = getValueByPath(values, field.namePath);
    setInlineEdit({
      key: field.key,
      value: current === undefined || current === null ? '' : String(current),
    });
  };

  const openEdit = (field: FieldMeta, anchorEl?: HTMLElement | null) => {
    if (anchorEl) anchorToElement(anchorEl);
    const kind = kindMap.get(field.key);
    const current = form.getFieldValue(field.namePath);
    if (kind === 'multiple') {
      setCheckedValues(Array.isArray(current) ? [...current] : []);
    }
    if (kind === 'range' || kind === 'generic') {
      snapshotRef.current = {
        key: field.key,
        value: current,
        openingSelect:
          kind === 'generic' && getSelectBehavior(field.element).native,
      };
    }
    updatePanel({ mode: 'edit', key: field.key });
  };

  /** 点击标签编辑：文本原地编辑，其余打开选值面板锚定标签下方 */
  const handleTagClick = (field: FieldMeta, el: HTMLElement) => {
    if (isFieldLocked(field)) return;
    setAllOpen(false);
    if (panel?.mode === 'edit' && panel.key === field.key) {
      closePanel('cancel');
      return;
    }
    if (panel) closePanel('cancel');
    if (kindMap.get(field.key) === 'text') {
      startInlineEdit(field);
      return;
    }
    openEdit(field, el);
  };

  /**
   * 从字段列表添加字段：框内立即插入「字段名:」空标签，
   * 面板原地切换为该字段的选值界面（文本字段直接原地编辑）。
   */
  const addField = (field: FieldMeta) => {
    if (isFieldLocked(field)) return;
    setActiveKeys((keys) =>
      keys.includes(field.key) ? keys : [...keys, field.key],
    );
    pendingNewKeyRef.current = field.key;
    if (kindMap.get(field.key) === 'text') {
      updatePanel(null);
      startInlineEdit(field);
      return;
    }
    openEdit(field);
  };

  const openAddPanel = () => {
    if (interactiveDisabled) return;
    // 全部字段都已选择时也打开面板，提示没有更多筛选条件，而不是点击无反应
    if (panel?.mode === 'add') return;
    if (panel) closePanel('cancel');
    anchorToElement(tailRef.current?.input ?? null);
    updatePanel({ mode: 'add' });
  };

  const commitInlineEdit = () => {
    const editing = inlineEditRef.current;
    if (!editing) return;
    const field = fieldMap.get(editing.key);
    setInlineEdit(null);
    pendingNewKeyRef.current = null;
    if (!field) return;
    if (editing.value === '') {
      removeField(field);
      return;
    }
    writeValue(field, editing.value);
  };

  const cancelInlineEdit = () => {
    const editing = inlineEditRef.current;
    if (!editing) return;
    setInlineEdit(null);
    const field = fieldMap.get(editing.key);
    if (
      field &&
      pendingNewKeyRef.current === field.key &&
      isEmptyValue(getValueByPath(values, field.namePath))
    ) {
      removeField(field, true);
    }
    pendingNewKeyRef.current = null;
  };

  /**
   * 尾部添加区直接打字回车，作为关键字字段的条件；
   * thenSearch 为点击右侧搜索按钮时，先把关键字落为标签再一并查询。
   */
  const commitKeyword = (
    rawText?: string,
    thenSearch = false,
    allowSearch = true,
  ) => {
    const text = (rawText ?? keyword).trim();
    if (!text) {
      closePanel('cancel');
      // 尾部回车提交尊重 isKeyPressSubmit（submitter={false} 时按文档
      // 回车仍可提交）；点击搜索按钮（thenSearch）不受此限制。
      if (allowSearch) onSearch();
      return;
    }
    const textFields = fields.filter(
      (field) => kindMap.get(field.key) === 'text' && !isFieldLocked(field),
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
   * 清除按钮：清除所有条件（全部标签与值，包括初始条件，尾部输入一并清空），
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
    setInlineEdit(null);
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

  const confirmEditor = (field: FieldMeta) => {
    if (interactiveDisabled) return;
    const current = form.getFieldValue(field.namePath);
    // 编辑期间值同步会保留标签。带标签的多选清空后，确认时与普通多选一样移除。
    const previous = snapshotRef.current?.value;
    const { native, multiple } = getSelectBehavior(field.element);
    const clearedMultipleSelect =
      native && multiple && Array.isArray(previous) && previous.length > 0;
    if (
      isEmptyValue(current) &&
      (pendingNewKeyRef.current === field.key || clearedMultipleSelect)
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

  const renderEditor = (field: FieldMeta) => (
    <div
      className={clsx(`${compactFilterClassName}-editor`, hashId)}
      key={field.key}
    >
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
          ...getFieldProps(field.element),
          disabled:
            interactiveDisabled || !!getFieldProps(field.element)?.disabled,
        },
        proFieldProps: {
          ...field.element.props.proFieldProps,
          light: false,
        },
      })}
    </div>
  );

  const renderPanelFooter = (onConfirm: () => void) => (
    <div className={clsx(`${compactFilterClassName}-panel-footer`, hashId)}>
      <Button
        size="small"
        disabled={interactiveDisabled}
        onClick={() => closePanel('cancel')}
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

  const renderPanelContent = () => {
    if (!panel) return null;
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
              {intl.getMessage(
                'form.compactFilter.noMore',
                '没有更多筛选条件了',
              )}
            </div>
          ) : null}
          {inactiveFields.map((field) => (
            <button
              key={field.key}
              type="button"
              disabled={isFieldLocked(field)}
              className={clsx(`${compactFilterClassName}-menu-item`, hashId)}
              onClick={() => addField(field)}
              data-testid={`compact-filter-add-${field.key}`}
            >
              {field.label}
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
                  writeValue(field, option.value);
                  closePanel('confirm');
                }}
                data-testid={`compact-filter-option-${field.key}-${String(option.value)}`}
              >
                {option.label}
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
          {renderPanelFooter(() => confirmMultiple(field))}
        </div>
      );
    }

    // range / generic：面板内选择器 + 确定/取消
    return (
      <div
        id={panelId}
        className={clsx(`${compactFilterClassName}-panel`, hashId)}
        data-testid="compact-filter-panel"
        onClick={(event) => event.stopPropagation()}
      >
        {renderEditor(field)}
        {renderPanelFooter(() => confirmEditor(field))}
      </div>
    );
  };

  const renderChip = (field: FieldMeta, inAllPanel = false) => {
    const kind = kindMap.get(field.key) ?? 'generic';
    // 范围/通用面板编辑中，标签仍展示打开时的快照值，确定后才更新
    const displayValue =
      panel?.mode === 'edit' &&
      panel.key === field.key &&
      snapshotRef.current?.key === field.key
        ? snapshotRef.current.value
        : getValueByPath(values, field.namePath);
    const valueText = formatValue(
      field.element,
      displayValue,
      kind,
      formatTexts,
      field.valueType,
    );
    const labelText = typeof field.label === 'string' ? field.label : field.key;

    if (inlineEdit?.key === field.key) {
      const placeholderText = getFieldProps(field.element)?.placeholder;
      return (
        <span
          key={field.key}
          className={clsx(
            `${compactFilterClassName}-tag`,
            `${compactFilterClassName}-tag-editing`,
            hashId,
          )}
          data-testid={`compact-filter-tag-${field.key}${inAllPanel ? '-all' : ''}`}
          onMouseDown={(event) => {
            // 再次点击正在编辑的空文本标签（点标签名等非输入区）时，
            // 不能让输入框失焦触发 commitInlineEdit 把空标签删掉；
            // 阻止默认失焦并保持原地编辑、聚焦输入框。
            if ((event.target as HTMLElement).tagName !== 'INPUT') {
              event.preventDefault();
              event.currentTarget
                .querySelector('input')
                ?.focus({ preventScroll: true });
            }
          }}
          onClick={(event) => {
            // antd Input affix wrapper 点击时会聚焦尾部输入框，
            // 会让原地编辑输入失焦并删掉空标签；标签内点击不冒泡到 wrapper。
            event.stopPropagation();
          }}
        >
          <span className={clsx(`${compactFilterClassName}-tag-text`, hashId)}>
            {field.label}:
          </span>
          <input
            autoFocus
            type={field.password ? 'password' : 'text'}
            aria-label={labelText}
            className={clsx(`${compactFilterClassName}-tag-input`, hashId)}
            value={inlineEdit.value}
            placeholder={
              typeof placeholderText === 'string' ? placeholderText : undefined
            }
            onChange={(event) =>
              setInlineEdit({ key: field.key, value: event.target.value })
            }
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                // 输入法组合输入期间确认候选的 Enter 不提交标签
                // （isComposing，部分浏览器以 keyCode 229 表示）
                if (event.nativeEvent.isComposing || event.keyCode === 229) {
                  return;
                }
                event.preventDefault();
                event.stopPropagation();
                commitInlineEdit();
              } else if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                cancelInlineEdit();
              }
            }}
            onBlur={commitInlineEdit}
          />
        </span>
      );
    }

    const locked = isFieldLocked(field);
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
          data-testid={`compact-filter-tag-${field.key}${inAllPanel ? '-all' : ''}`}
          onClick={(event) => handleTagClick(field, event.currentTarget)}
          onKeyDown={(event) => {
            // 只响应标签自身按键：内部删除按钮的 Enter/Space 不能被
            // 拦截，否则键盘无法删除标签（默认激活被 preventDefault）
            if (event.target !== event.currentTarget) return;
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              handleTagClick(field, event.currentTarget);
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
        className={clsx(`${compactFilterClassName}-tag`, hashId)}
        style={{ maxWidth: tagMaxWidth }}
        data-testid={`compact-filter-tag-${field.key}${inAllPanel ? '-all' : ''}`}
        title={valueText ? `${labelText}: ${valueText}` : `${labelText}:`}
        onClick={(event) => handleTagClick(field, event.currentTarget)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            handleTagClick(field, event.currentTarget);
          }
        }}
      >
        <span className={clsx(`${compactFilterClassName}-tag-text`, hashId)}>
          {field.label}: {valueText}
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

  return wrapSSR(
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
          const target = event.target as HTMLElement;
          // 面板/嵌套弹层虽是 Portal 渲染，React 事件仍会冒泡到这里：
          // 面板内点击（空白、多选行、日期单元格等）绝不能触发打开添加面板，
          // 否则当前选值面板会被 dismiss 掉让用户重新选择条件。
          if (
            target.closest(
              `button, input, textarea, .${compactFilterClassName}-tag, .${antdPrefixCls}-popover, [class*="-picker-dropdown"], [class*="-select-dropdown"], [class*="-cascader-dropdown"], [class*="-tree-select-dropdown"], [class*="-dropdown"]`,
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
          已选条件标签放在 prefix 中横向滚动，尾部即 Input 本身（添加区），
          清除走 allowClear 形态（CloseCircleFilled），查看全部图标在 suffix 中、
          位于清除按钮与搜索按钮之间。
        */}
        {(() => {
          const searchProps: React.ComponentProps<typeof Input.Search> = {
            ref: tailRef,
            className: clsx(
              `${compactFilterClassName}-search`,
              `${compactFilterClassName}-search-${overflow === 'wrap' ? 'wrap-mode' : overflow}`,
              hashId,
            ),
            size,
            variant,
            status,
            disabled,
            readOnly: readonly,
            value: keyword,
            placeholder:
              placeholder ??
              intl.getMessage(
                'form.compactFilter.placeholder',
                '点击此处添加筛选条件',
              ),
            'aria-label': intl.getMessage('form.compactFilter.add', '添加筛选'),
            'aria-haspopup': 'listbox' as const,
            'aria-expanded': panel !== null,
            'aria-controls': panelId,
            'data-testid': 'compact-filter-add',
            prefix: activeFields.length ? (
              <div
                className={clsx(`${compactFilterClassName}-tags-wrap`, hashId)}
              >
                <div
                  className={clsx(
                    `${compactFilterClassName}-tags`,
                    `${compactFilterClassName}-tags-${overflow === 'wrap' ? 'wrap-mode' : overflow}`,
                    hashId,
                  )}
                  ref={tagsRef}
                  onScroll={(event) => {
                    const el = event.currentTarget;
                    atTailRef.current =
                      el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
                    updateScrollThumb();
                  }}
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
            ) : undefined,
            suffix: (
              <>
                {showClear &&
                (hasConditions || keyword) &&
                (!showSearch || !keyword) ? (
                  // allowClear 图标仅在尾部有输入时由 antd 渲染；尾部为空但已有
                  // 条件时，用同款 clear-icon 形态补一个清除按钮，语义同为清除所有条件。
                  // 无条件时不渲染，清除图标隐藏。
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
                    placement="bottomRight"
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
            // 搜索按钮用 antd Input.Search 自带 enterButton 形态（含其默认
            // 搜索 icon、primary 样式、loading/disabled 处理），不自定义 icon。
            enterButton: true,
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
              if (event.key === 'ArrowDown') {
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
                event.preventDefault();
                event.stopPropagation();
                setKeyword('');
                closePanel('cancel');
              }
            },
            onPressEnter: (event: React.KeyboardEvent<HTMLInputElement>) => {
              // 输入法组合输入期间确认候选的 Enter 不落关键字/不查询。
              // compositionend 后 isComposing=false、keyCode=229 的 Enter，
              // antd Input.Search 仍会随后调用 onSearch，必须一并抑制，
              // 否则确认候选文字会变成提交（isKeyPressSubmit=false 亦然）。
              if (event.nativeEvent.isComposing || event.keyCode === 229) {
                if (!event.nativeEvent.isComposing) {
                  suppressSearchRef.current = true;
                }
                return;
              }
              // 阻止 BaseForm 的回车提交，手动提交语义由 commitKeyword 决定
              event.preventDefault();
              event.stopPropagation();
              suppressSearchRef.current = true;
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
          面板在字段列表与选值界面之间原地切换（DevUI 形态）。
        */}
        <Popover
          trigger={[]}
          placement={placement ?? 'bottomLeft'}
          arrow={false}
          destroyOnHidden
          {...popoverProps}
          open={panel !== null}
          content={renderPanelContent()}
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
                (editingKind === 'range' || editingKind === 'generic')
              ),
          )
          .map((field) => (
            <React.Fragment key={field.key}>
              {React.cloneElement(field.element, stripInitialValue(field, {}))}
            </React.Fragment>
          ))}
      </div>
    </div>,
  );
};

function CompactFilterComponent<T = Record<string, unknown>>(
  props: CompactFilterProps<T>,
) {
  const {
    size,
    className,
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
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const prefixCls = getPrefixCls('pro-form');
  const antdPrefixCls = getPrefixCls();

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

  return (
    <BaseForm
      size={size}
      disabled={disabled}
      readonly={readonly}
      loading={!!loading}
      autoFocusFirstInput={false}
      syncToUrl={syncToUrl}
      extraUrlParams={extraUrlParams}
      className={className}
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
            items={filterItems || []}
            size={size}
            variant={variant}
            status={status}
            disabled={disabled}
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
    />
  );
}

type CompactFilterType = typeof CompactFilterComponent &
  typeof compactFilterFieldComponents;
const CompactFilter = CompactFilterComponent as CompactFilterType;
Object.assign(CompactFilter, compactFilterFieldComponents);
(CompactFilter as { displayName?: string }).displayName = 'CompactFilter';

export { CompactFilter };
export default CompactFilter;
