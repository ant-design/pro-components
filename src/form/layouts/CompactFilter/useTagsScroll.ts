import type React from 'react';
import { useEffect, useRef, useState } from 'react';

type UseTagsScrollOptions = {
  overflow: 'scroll' | 'wrap';
  direction?: 'ltr' | 'rtl';
  disabled?: boolean;
  compactFilterClassName: string;
  activeKeys: string[];
  values: Record<string, unknown>;
  keyword: string;
  pendingTextKey: string | null;
};

export const useTagsScroll = ({
  overflow,
  direction,
  disabled,
  compactFilterClassName,
  activeKeys,
  values,
  keyword,
  pendingTextKey,
}: UseTagsScrollOptions) => {
  const tagsRef = useRef<HTMLDivElement>(null);
  const prevActiveCountRef = useRef(activeKeys.length);
  /**
   * 标签区当前是否贴在尾部：贴尾时内容变宽/容器变窄都重新滚到尾部，
   * 保证最后一个标签完整可见；用户手动拖离尾部后不再强行拉回。
   */
  const atTailRef = useRef(true);
  const [tagsOverflow, setTagsOverflow] = useState(false);
  // 自定义 overlay 滚动条 thumb 的位置/宽度（px，相对标签区宽度）；
  // 拖拉中强制显示，避免指针移出框体时消失。
  const [scrollThumb, setScrollThumb] = useState({ left: 0, width: 0 });
  // 横向滚动左右溢出状态，驱动边缘渐隐遮罩（避免标签在视口边界被生硬切半）。
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false });
  const [scrollbarDragging, setScrollbarDragging] = useState(false);
  const scrollbarCleanupRef = useRef<(() => void) | null>(null);
  const scrollRaf1Ref = useRef<number | null>(null);
  const scrollRaf2Ref = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const cancelScheduledScroll = () => {
    if (scrollRaf1Ref.current !== null) {
      cancelAnimationFrame(scrollRaf1Ref.current);
      scrollRaf1Ref.current = null;
    }
    if (scrollRaf2Ref.current !== null) {
      cancelAnimationFrame(scrollRaf2Ref.current);
      scrollRaf2Ref.current = null;
    }
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = null;
    }
  };

  // 卸载时清理待执行的贴尾滚动与拖拽的 window 监听、body class，避免泄漏
  useEffect(
    () => () => {
      cancelScheduledScroll();
      scrollbarCleanupRef.current?.();
    },
    [],
  );

  const isTagsRtl = (el: HTMLElement) =>
    direction === 'rtl' || window.getComputedStyle(el).direction === 'rtl';

  const updateScrollThumb = () => {
    const el = tagsRef.current;
    if (!el) return;
    const { scrollWidth, clientWidth, scrollLeft } = el;
    if (clientWidth <= 0 || scrollWidth <= clientWidth + 1) {
      setScrollThumb((prev) =>
        prev.width === 0 ? prev : { left: 0, width: 0 },
      );
      setScrollEdges((prev) =>
        !prev.left && !prev.right ? prev : { left: false, right: false },
      );
      return;
    }
    const maxScroll = scrollWidth - clientWidth;
    const isRtl = isTagsRtl(el);
    const offset = isRtl ? Math.abs(scrollLeft) : scrollLeft;
    const clampedOffset = Math.min(Math.max(offset, 0), maxScroll);
    const hasStart = clampedOffset > 1;
    const hasEnd = clampedOffset < maxScroll - 1;
    const nextLeft = isRtl ? hasEnd : hasStart;
    const nextRight = isRtl ? hasStart : hasEnd;
    setScrollEdges((prev) =>
      prev.left === nextLeft && prev.right === nextRight
        ? prev
        : { left: nextLeft, right: nextRight },
    );
    const width = Math.min(
      clientWidth,
      Math.max(24, Math.round((clientWidth * clientWidth) / scrollWidth)),
    );
    const visualRatio = isRtl
      ? (maxScroll - clampedOffset) / maxScroll
      : clampedOffset / maxScroll;
    const left = Math.round(visualRatio * (clientWidth - width));
    setScrollThumb((prev) =>
      prev.left === left && prev.width === width ? prev : { left, width },
    );
  };

  const scrollTagsToTail = () => {
    const el = tagsRef.current;
    if (!el || !atTailRef.current) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = isTagsRtl(el) ? -maxScroll || 0 : el.scrollWidth;
    updateScrollThumb();
  };

  const scheduleScrollTagsToTail = () => {
    // 新增标签的文案回填、suffix 图标出现都会在首帧之后改变可滚动宽度，
    // 只在 effect 当帧滚一次距离不够，最后一个标签会被截断；
    // 布局稳定后再校正两次，scrollLeft 赋值会被浏览器钳制到最大值。
    cancelScheduledScroll();
    scrollRaf1Ref.current = requestAnimationFrame(() => {
      scrollRaf1Ref.current = null;
      scrollRaf2Ref.current = requestAnimationFrame(() => {
        scrollRaf2Ref.current = null;
        scrollTagsToTail();
      });
    });
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      scrollTagsToTail();
    }, 80);
  };

  const handleTagsScroll = (event: React.UIEvent<HTMLDivElement>) => {
    if (overflow !== 'scroll') return;
    const el = event.currentTarget;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const offset = isTagsRtl(el) ? Math.abs(el.scrollLeft) : el.scrollLeft;
    atTailRef.current = offset >= maxScroll - 2;
    if (!atTailRef.current) {
      cancelScheduledScroll();
    }
    updateScrollThumb();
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
    cancelScheduledScroll();
    const track = event.currentTarget;
    const trackRect = track.getBoundingClientRect();
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (el.clientWidth <= 0 || maxScroll <= 0) return;
    const isRtl = isTagsRtl(el);
    const thumbWidth = scrollThumb.width || 24;
    const travel = Math.max(1, trackRect.width - thumbWidth);
    const syncAtTail = () => {
      const offset = isRtl ? Math.abs(el.scrollLeft) : el.scrollLeft;
      atTailRef.current = offset >= maxScroll - 2;
    };
    const isThumb = (event.target as HTMLElement).closest(
      `[data-testid="compact-filter-scrollbar-thumb"]`,
    );
    if (!isThumb) {
      // 点轨道：thumb 中心跳到点击处
      const ratio = Math.min(
        Math.max((event.clientX - trackRect.left - thumbWidth / 2) / travel, 0),
        1,
      );
      el.scrollLeft = isRtl ? -(1 - ratio) * maxScroll || 0 : ratio * maxScroll;
      syncAtTail();
      updateScrollThumb();
    }
    const startX = event.clientX;
    const startScrollLeft = el.scrollLeft;
    const draggingBodyClassName = `${compactFilterClassName}-scrollbar-dragging-body`;
    setScrollbarDragging(true);
    // drag 开始后把 grabbing 光标提升到 body：指针移出滚动条/框体时，
    // 不再依赖 thumb 的 :active/:hover，仍全程保持抓手样式，松开才恢复。
    document.body.classList.add(draggingBodyClassName);
    const onMove = (moveEvent: PointerEvent) => {
      const nextScrollLeft =
        startScrollLeft + ((moveEvent.clientX - startX) / travel) * maxScroll;
      el.scrollLeft = isRtl
        ? Math.min(Math.max(nextScrollLeft, -maxScroll), 0) || 0
        : Math.min(Math.max(nextScrollLeft, 0), maxScroll);
      syncAtTail();
      updateScrollThumb();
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

  // 标签溢出检测：scroll 模式下决定「查看全部」图标与自定义滚动条是否出现
  useEffect(() => {
    if (overflow !== 'scroll') {
      setTagsOverflow(false);
      setScrollEdges((prev) =>
        !prev.left && !prev.right ? prev : { left: false, right: false },
      );
      return undefined;
    }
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKeys, values, overflow, pendingTextKey, direction]);

  // 自动滚动到尾部（仅 scroll 模式）：初始渲染、新增标签时强制贴尾；
  // 标签文案回填变宽、清除/查看全部图标或尾部前缀出现使容器变窄时，
  // 只要此前贴在尾部就重新滚到最大距离，确保最后一个筛选项完整显示。
  useEffect(() => {
    if (overflow !== 'scroll') return;
    if (activeKeys.length > prevActiveCountRef.current) {
      atTailRef.current = true;
    }
    prevActiveCountRef.current = activeKeys.length;
    if (atTailRef.current) scheduleScrollTagsToTail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeKeys,
    values,
    keyword,
    tagsOverflow,
    overflow,
    pendingTextKey,
    direction,
  ]);

  return {
    tagsRef,
    tagsOverflow,
    scrollThumb,
    scrollEdges,
    scrollbarDragging,
    handleTagsScroll,
    handleScrollbarPointerDown,
  };
};
