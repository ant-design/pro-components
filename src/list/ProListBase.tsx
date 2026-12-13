/**
 * 内部 List 容器与 List.Item / List.Item.Meta 实现，用于替代 antd List（antd List 已停止维护）
 * 保持与 antd List 相同的 DOM 结构及类名，以便复用 antd 的 list 样式
 */
import { ConfigProvider, Empty, Pagination, Spin } from 'antd';
import { clsx } from 'clsx';
import React, { useContext, useMemo } from 'react';
import type { PaginationConfig } from '../utils/antdTypes';
import { getResponsiveValue, useResponsiveScreens } from '../utils/responsive';

export type ColumnCount = number;
export type ColumnType =
  'gutter' | 'column' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';
export interface ListGridType {
  gutter?: number | [number, number];
  column?: ColumnCount;
  xs?: ColumnCount;
  sm?: ColumnCount;
  md?: ColumnCount;
  lg?: ColumnCount;
  xl?: ColumnCount;
  xxl?: ColumnCount;
}
export type ListSize = 'small' | 'default' | 'large';
export type ListItemLayout = 'horizontal' | 'vertical';
export interface ListLocale {
  emptyText?: React.ReactNode;
}
export interface ListProps<T = Record<string, unknown>> {
  variant?: 'outlined' | 'borderless' | 'filled';
  className?: string;
  rootClassName?: string;
  style?: React.CSSProperties;
  /** 限制列表内容区域高度并启用滚动；分页、工具栏不参与滚动。 */
  scroll?: { x?: string | number | true; y?: string | number };
  children?: React.ReactNode;
  dataSource?: T[];
  extra?: React.ReactNode;
  grid?: ListGridType;
  id?: string;
  itemLayout?: ListItemLayout;
  loading?: boolean | { spinning?: boolean };
  loadMore?: React.ReactNode;
  pagination?: PaginationConfig | false;
  prefixCls?: string;
  rowKey?: ((item: T) => React.Key) | keyof T;
  renderItem?: (
    item: T,
    index: number,
    defaultDom: React.JSX.Element | null,
  ) => React.ReactNode;
  size?: ListSize;
  split?: boolean;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  locale?: ListLocale;
  hashId?: string;
  /**
   * 为 true 时认为 dataSource 已由上游（ListView）按分页处理好，容器内不再二次 slice。
   */
  suppressContainerDataSlice?: boolean;
}

export const ProListContext = React.createContext<{
  grid?: ListGridType;
  itemLayout?: ListItemLayout;
}>({});

export interface ListItemMetaProps {
  avatar?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
  description?: React.ReactNode;
  prefixCls?: string;
  style?: React.CSSProperties;
  title?: React.ReactNode;
}

export const ProListItemMeta: React.FC<ListItemMetaProps> = ({
  prefixCls: customizePrefixCls,
  className,
  avatar,
  title,
  description,
  ...rest
}) => {
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const prefixCls = getPrefixCls('pro-list', customizePrefixCls);
  const classString = clsx(`${prefixCls}-item-meta`, className);
  const content =
    title || description ? (
      <div className={`${prefixCls}-item-meta-content`}>
        {title && <h4 className={`${prefixCls}-item-meta-title`}>{title}</h4>}
        {description && (
          <div className={`${prefixCls}-item-meta-description`}>
            {description}
          </div>
        )}
      </div>
    ) : null;
  return (
    <div {...rest} className={classString}>
      {avatar && (
        <div className={`${prefixCls}-item-meta-avatar`}>{avatar}</div>
      )}
      {content}
    </div>
  );
};

export interface ListItemProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  children?: React.ReactNode;
  prefixCls?: string;
  style?: React.CSSProperties;
  extra?: React.ReactNode;
  actions?: React.ReactNode[];
}

const InternalProListItem = React.forwardRef<HTMLDivElement, ListItemProps>(
  (props, ref) => {
    const {
      prefixCls: customizePrefixCls,
      children,
      actions,
      extra,
      className,
      ...rest
    } = props;
    const { grid, itemLayout } = useContext(ProListContext);
    const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
    const prefixCls = getPrefixCls('pro-list', customizePrefixCls);

    const actionsContent =
      actions && actions.length > 0 ? (
        <div
          key="actions"
          className={`${prefixCls}-item-action`}
          onClick={(e) => e.stopPropagation()}
        >
          {actions.map((action, i) => (
            <div key={i} className={`${prefixCls}-item-action-item`}>
              {action}
            </div>
          ))}
        </div>
      ) : null;

    const isVerticalWithExtra = itemLayout === 'vertical' && extra != null;

    const extraContent =
      extra != null ? (
        <div className={`${prefixCls}-item-extra`} key="extra">
          {extra}
        </div>
      ) : null;

    const mainContent = (
      <div className={`${prefixCls}-item-main`} key="main">
        {children}
        {actionsContent}
        {!isVerticalWithExtra && extraContent}
      </div>
    );

    const itemChildren = (
      <div
        ref={ref}
        {...(rest as React.HTMLAttributes<HTMLElement>)}
        className={clsx(`${prefixCls}-item`, className)}
      >
        {mainContent}
        {isVerticalWithExtra && extraContent}
      </div>
    );

    if (grid) {
      return (
        <div
          style={{ display: 'flex', flexDirection: 'column', width: '100%' }}
        >
          {itemChildren}
        </div>
      );
    }
    return itemChildren as React.ReactElement;
  },
);
InternalProListItem.displayName = 'ProListItem';

export const ProListItem = InternalProListItem as typeof InternalProListItem & {
  Meta: typeof ProListItemMeta;
};
ProListItem.Meta = ProListItemMeta;

function getRowKey<T>(
  item: T,
  index: number,
  rowKey?: ListProps<T>['rowKey'],
): React.Key {
  if (typeof rowKey === 'function') {
    return rowKey(item);
  }
  if (rowKey && typeof item === 'object' && item !== null && rowKey in item) {
    return (item as Record<string, unknown>)[rowKey as string] as React.Key;
  }
  if (typeof item === 'object' && item !== null && 'key' in item) {
    return (item as { key?: React.Key }).key as React.Key;
  }
  return `list-item-${index}`;
}

const defaultPaginationProps = {
  current: 1,
  total: 0,
  position: 'bottom' as const,
};

const ProListContainerInner = React.forwardRef<HTMLDivElement, ListProps>(
  function ProListContainerInner(props, ref) {
    const {
      pagination = false,
      prefixCls: customizePrefixCls,
      variant = 'borderless',
      split = true,
      className,
      rootClassName,
      style,
      scroll,
      children,
      itemLayout,
      loadMore,
      grid,
      dataSource = [],
      size: customizeSize = 'default',
      header,
      footer,
      loading = false,
      rowKey,
      renderItem,
      locale,
      hashId: propHashId,
      suppressContainerDataSlice,
      ...rest
    } = props;

    const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
    const prefixCls = getPrefixCls('pro-list', customizePrefixCls);

    const paginationObj =
      pagination && typeof pagination === 'object' ? pagination : {};
    const [paginationCurrent, setPaginationCurrent] = React.useState(
      paginationObj.defaultCurrent ?? 1,
    );
    const [paginationSize, setPaginationSize] = React.useState(
      paginationObj.defaultPageSize ?? 10,
    );

    const sizeCls =
      customizeSize === 'large' ? 'lg' : customizeSize === 'small' ? 'sm' : '';
    const isSomethingAfterLastItem = !!(loadMore || pagination || footer);

    const paginationProps = useMemo(
      () => ({
        ...defaultPaginationProps,
        total: dataSource.length,
        current: paginationCurrent,
        pageSize: paginationSize,
        ...(pagination && typeof pagination === 'object' ? pagination : {}),
      }),
      [dataSource.length, pagination, paginationCurrent, paginationSize],
    );
    const largestPage = Math.ceil(
      paginationProps.total / (paginationProps.pageSize || 10),
    );
    const currentPage = Math.min(
      paginationProps.current ?? 1,
      Math.max(1, largestPage),
    );

    const splitDataSource = useMemo(() => {
      if (!pagination || !dataSource.length) {
        return dataSource;
      }
      if (suppressContainerDataSlice) {
        return dataSource;
      }
      const pageSize = paginationProps.pageSize ?? 10;
      const total = paginationProps.total ?? 0;
      // 父组件已分页（如 ListView 传入 pageData）时不再二次 slice
      if (
        total > 0 &&
        dataSource.length <= pageSize &&
        total > dataSource.length
      ) {
        return dataSource;
      }
      const start = (currentPage - 1) * pageSize;
      return dataSource.slice(start, start + pageSize);
    }, [
      dataSource,
      pagination,
      currentPage,
      paginationProps.pageSize,
      paginationProps.total,
      suppressContainerDataSlice,
    ]);

    const renderInternalItem = (
      item: Record<string, unknown>,
      index: number,
    ) => {
      if (!renderItem) return null;
      const key = getRowKey(item, index, rowKey);
      return (
        <React.Fragment key={key}>
          {renderItem(item, index, null)}
        </React.Fragment>
      );
    };

    const screens = useResponsiveScreens();

    /**
     * 根据当前断点获取列数，与 antd Grid/Card 响应式逻辑一致
     */
    const getResponsiveColumn = useMemo((): number => {
      if (!grid) return 1;
      return getResponsiveValue(
        screens,
        {
          xs: grid.xs,
          sm: grid.sm,
          md: grid.md,
          lg: grid.lg,
          xl: grid.xl,
          xxl: grid.xxl,
        },
        (grid.column as number) || 1,
      );
    }, [grid, screens]);

    /**
     * 计算 grid 容器样式（flex 布局）
     */
    const gridContainerStyle = useMemo(() => {
      if (!grid) return undefined;

      const style: React.CSSProperties = {
        display: 'flex',
        flexWrap: 'wrap',
      };

      if (grid.gutter) {
        const [horizontal, vertical] = Array.isArray(grid.gutter)
          ? grid.gutter
          : [grid.gutter, grid.gutter];
        const h = Number(horizontal) || 0;
        const v = Number(vertical) || 0;

        style.marginInline = `${-h / 2}px`;
        style.marginBlock = `${-v / 2}px`;
      }

      return style;
    }, [grid?.gutter]);

    /**
     * 计算每个 item 的样式（flex 子项）
     */
    const colStyle = useMemo(() => {
      if (!grid) return undefined;

      const { gutter } = grid;
      const column = getResponsiveColumn;

      const style: React.CSSProperties = {
        display: 'flex',
      };

      if (gutter) {
        const [horizontal, vertical] = Array.isArray(gutter)
          ? gutter
          : [gutter, gutter];
        const h = Number(horizontal) || 0;
        const v = Number(vertical) || 0;

        style.paddingInline = `${h / 2}px`;
        style.paddingBlock = `${v / 2}px`;
      }

      // 计算每列的宽度（确保 column 有效，避免除以零）
      if (column > 0) {
        // 使用 flex-basis 和 max-width 确保准确的宽度
        const percentage = 100 / column;
        style.flexBasis = `${percentage}%`;
        style.maxWidth = `${percentage}%`;
      }

      return style;
    }, [grid?.gutter, getResponsiveColumn]);

    const { renderEmpty } = useContext(ConfigProvider.ConfigContext);
    let childrenContent: React.ReactNode;
    const isLoading =
      typeof loading === 'boolean' ? loading : !!loading?.spinning;

    if (splitDataSource.length > 0) {
      const items = splitDataSource.map((item, idx) =>
        renderInternalItem(item, idx),
      );
      childrenContent = grid ? (
        <div
          className={`${prefixCls}-grid-container`}
          style={gridContainerStyle}
        >
          {items.map((child, idx) => (
            <div
              key={child?.key ?? idx}
              className={`${prefixCls}-grid-col`}
              style={colStyle}
            >
              {child}
            </div>
          ))}
        </div>
      ) : (
        items
      );
    } else if (!children) {
      const emptyContent = locale?.emptyText ??
        (typeof renderEmpty === 'function' ? renderEmpty('List') : null) ?? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
        );
      childrenContent = (
        <div className={`${prefixCls}-empty-text`}>{emptyContent}</div>
      );
    } else {
      childrenContent = children;
    }

    const paginationPosition = paginationProps.position ?? 'bottom';
    const showPaginationTop =
      pagination &&
      (paginationPosition === 'top' || paginationPosition === 'both');
    const showPaginationBottom =
      pagination &&
      (paginationPosition === 'bottom' || paginationPosition === 'both');

    const paginationNode = pagination && (
      <div className={`${prefixCls}-pagination`}>
        <Pagination
          align="end"
          {...paginationProps}
          current={currentPage}
          onChange={(page, pageSize) => {
            setPaginationCurrent(page);
            setPaginationSize(pageSize ?? 10);
            pagination?.onChange?.(page, pageSize ?? 10);
          }}
          onShowSizeChange={(current, size) => {
            setPaginationCurrent(current);
            setPaginationSize(size);
            pagination?.onShowSizeChange?.(current, size);
          }}
        />
      </div>
    );

    const contextValue = useMemo(
      () => ({ grid, itemLayout }),
      [
        itemLayout,
        grid?.gutter,
        grid?.column,
        grid?.xs,
        grid?.sm,
        grid?.md,
        grid?.lg,
        grid?.xl,
        grid?.xxl,
      ],
    );

    const classString = clsx(
      prefixCls,
      {
        [`${prefixCls}-vertical`]: itemLayout === 'vertical',
        [`${prefixCls}-${sizeCls}`]: sizeCls,
        [`${prefixCls}-split`]: split,
        [`${prefixCls}-${variant}`]: variant,
        [`${prefixCls}-loading`]: isLoading,
        [`${prefixCls}-grid`]: !!grid,
        [`${prefixCls}-something-after-last-item`]: isSomethingAfterLastItem,
      },
      propHashId,
      className,
      rootClassName,
    );
    return (
      <ProListContext.Provider value={contextValue}>
        <div
          ref={ref}
          style={style}
          className={classString}
          data-testid="pro-list-view"
          {...rest}
        >
          <Spin spinning={isLoading}>
            {showPaginationTop && paginationNode}
            {header && <div className={`${prefixCls}-header`}>{header}</div>}
            {scroll ? (
              <div
                className={`${prefixCls}-scroll`}
                style={{
                  maxHeight: scroll.y,
                  overflowY: scroll.y === undefined ? undefined : 'auto',
                  overflowX: scroll.x === undefined ? undefined : 'auto',
                }}
              >
                <div
                  style={{
                    minWidth: scroll.x === true ? 'max-content' : scroll.x,
                  }}
                >
                  {childrenContent}
                </div>
              </div>
            ) : (
              childrenContent
            )}
            {footer && <div className={`${prefixCls}-footer`}>{footer}</div>}
            {loadMore}
            {showPaginationBottom && paginationNode}
          </Spin>
        </div>
      </ProListContext.Provider>
    );
  },
) as <T>(
  props: ListProps<T> & { ref?: React.Ref<HTMLDivElement> },
) => React.ReactElement;

(
  ProListContainerInner as React.FC<unknown> & { displayName?: string }
).displayName = 'ProListContainer';

export const ProListContainer = ProListContainerInner;
