import type { DragEndEvent } from '@dnd-kit/core';
import {
  DndContext,
  PointerSensor,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { GetRowKey, TableComponents } from '@rc-component/table/es/interface';
import React, { createContext, useContext, useMemo } from 'react';
import { useRefFunction } from '../../utils';

const SortableItemContextValue = createContext<{
  handle: React.ReactNode;
}>({ handle: null });

/** Prevent dnd-kit from scrolling the page after a pointer leaves the table. */
export const DRAG_SORT_AUTO_SCROLL = false;

/**
 * 拖拽排序表格的行，
 * 如果有 DragHandle 回给 dragSortKey 所在的行注入 provide 和 handle
 * 如果没有整个行都支持拖拽
 * @param props
 * @returns
 */
const SortableRow = (props: any) => {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: props.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    ...props?.style,
  };
  const { DragHandle, dragSortKey, ...rest } = props;

  if (dragSortKey) {
    const doms: React.ReactNode[] = [];
    React.Children.forEach(rest.children, (child: any, index) => {
      if (child.key === dragSortKey) {
        doms.push(
          <SortableItemContextValue.Provider
            key={child.key || index}
            value={{
              handle: (
                <DragHandle
                  rowData={child?.props?.record}
                  index={child?.props?.index}
                  {...listeners}
                  {...attributes}
                />
              ),
            }}
          >
            {child}
          </SortableItemContextValue.Provider>,
        );
        return;
      }
      doms.push(child);
    });
    return (
      <tr {...rest} ref={setNodeRef} style={style}>
        {doms}
      </tr>
    );
  }

  return (
    <tr
      {...rest}
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
    />
  );
};

/**
 * 拖拽排序表格的 cell，用与判断要不要展示 handle
 */
const SortableItemCell = React.memo((props: any) => {
  const { dragSortKey: _dragSortKey, ...rest } = props;
  const { handle } = useContext(SortableItemContextValue);
  if (handle) {
    return (
      <td {...rest}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {handle} {rest.children}
        </div>
      </td>
    );
  }

  return <td {...rest} />;
});

export interface UseDragSortOptions<T> {
  dataSource?: T[];
  onDragSortEnd?: (
    beforeIndex: number,
    afterIndex: number,
    newDataSource: T[],
  ) => Promise<void> | void;
  dragSortKey?: string;
  components?: TableComponents<T>;
  rowKey: PropertyKey | GetRowKey<T>;
  DragHandle: React.FC<any>;
}

const SortContainer = (p: any) => <tbody {...p} />;

export function useDragSort<T extends Record<PropertyKey, any>>(
  props: UseDragSortOptions<T>,
) {
  const { dataSource = [], onDragSortEnd, DragHandle, dragSortKey } = props;
  // PointerSensor already handles mouse input. Registering MouseSensor as well
  // can activate two sensor lifecycles for the same mouse gesture.
  const sensors = useSensors(useSensor(PointerSensor));

  // Keep the callback identity stable while reading the latest data. Changing the
  // wrapper component type on every request used to remount rc-table and reset
  // its horizontal/vertical scroll position (#8342, #8404).
  const handleDragEnd = useRefFunction((event: DragEndEvent) => {
    const { active, over } = event;
    if (over?.id?.toString() && active.id !== over?.id) {
      const newData = arrayMove<T>(
        dataSource || [],
        parseInt(active.id as string),
        parseInt(over.id as string),
      );
      onDragSortEnd?.(
        parseInt(active.id as string),
        parseInt(over.id as string),
        newData || [],
      );
    }
  });

  const DraggableContainer = useRefFunction((p: any) => (
    <SortableContext
      items={dataSource.map((_, index) => index?.toString())}
      strategy={verticalListSortingStrategy}
    >
      <SortContainer {...p} />
    </SortableContext>
  ));

  const DraggableBodyRow = useRefFunction((p: any) => {
    const { ...restProps } = p;
    const { rowKey } = props;
    const index = dataSource
      .findIndex((item, position) => {
        const key =
          typeof rowKey === 'function' ? rowKey(item, position) : item[rowKey];
        return key === restProps['data-row-key'];
      })
      .toString();

    return (
      <SortableRow
        id={index}
        dragSortKey={dragSortKey}
        DragHandle={DragHandle}
        key={index}
        {...restProps}
      />
    );
  });

  const components = useMemo<TableComponents<T>>(() => {
    if (!dragSortKey) return props.components || {};
    return {
      ...props.components,
      body: {
        wrapper: DraggableContainer,
        row: DraggableBodyRow,
        cell: SortableItemCell,
        ...(props.components?.body || {}),
      },
    };
  }, [dragSortKey, DraggableBodyRow, DraggableContainer, props.components]);

  const memoDndContext = useMemo(
    () => (contextProps: any) => {
      return (
        <DndContext
          autoScroll={DRAG_SORT_AUTO_SCROLL}
          modifiers={[restrictToVerticalAxis]}
          sensors={sensors}
          collisionDetection={rectIntersection}
          onDragEnd={handleDragEnd}
        >
          {contextProps.children}
        </DndContext>
      );
    },
    [handleDragEnd, sensors],
  );

  return {
    DndContext: memoDndContext,
    components,
  };
}
