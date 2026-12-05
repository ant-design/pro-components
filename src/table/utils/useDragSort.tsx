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
import type {
  GetComponentProps,
  GetRowKey,
  TableComponents,
} from '@rc-component/table/es/interface';
import React, { createContext, useContext, useMemo } from 'react';
import { useRefFunction } from '../../utils';

const SortableItemContextValue = createContext<{
  handle: React.ReactNode;
}>({ handle: null });

/** Prevent dnd-kit from scrolling the page after a pointer leaves the table. */
export const DRAG_SORT_AUTO_SCROLL = false;

/**
 * Prop through which useDragSort hands `DraggableBodyRow` the record rc-table is rendering.
 * A rendered row can't always be found in dataSource by its key: rc-table evaluates a
 * function rowKey with its index inside the current page. The prop is picked off before
 * the rest of the row props reach the <tr>.
 */
export const DRAG_SORT_RECORD = 'data-pro-drag-sort-record';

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
  onRow?: GetComponentProps<T>;
  rowKey: PropertyKey | GetRowKey<T>;
  DragHandle: React.FC<any>;
}

const SortContainer = (p: any) => <tbody {...p} />;

function hasSameFields(source: unknown, copy: Record<string, unknown>) {
  if (!source || typeof source !== 'object') {
    return false;
  }
  const keys = Object.keys(copy);
  return (
    keys.length === Object.keys(source).length &&
    keys.every((key) => (source as Record<string, unknown>)[key] === copy[key])
  );
}

/**
 * Finds the position of the record rc-table rendered for a row.
 *
 * antd renders a copy of a record while a local filter is active, and a copy of a tree parent
 * whose children it sorted or filtered. The copy keeps the fields of the original, and with a
 * field name as rowKey also the key, so a record that is not in dataSource by reference is
 * looked up by that key. A function rowKey was evaluated with the index inside the current
 * page and can't be evaluated again for the original, so then the fields are compared instead.
 */
function findRecordIndex<T extends Record<PropertyKey, any>>(
  dataSource: T[],
  record: unknown,
  rowKey: PropertyKey | GetRowKey<T>,
  renderedKey: unknown,
) {
  const byReference = dataSource.indexOf(record as T);
  if (byReference !== -1 || !record || typeof record !== 'object') {
    return byReference;
  }
  if (typeof rowKey !== 'function') {
    return dataSource.findIndex((item) => item?.[rowKey] === renderedKey);
  }
  const copy = record as Record<string, unknown>;
  return dataSource.findIndex((item) => hasSameFields(item, copy));
}

export function useDragSort<T extends Record<PropertyKey, any>>(
  props: UseDragSortOptions<T>,
) {
  const {
    dataSource = [],
    onDragSortEnd,
    DragHandle,
    dragSortKey,
    rowKey,
  } = props;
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
    const { [DRAG_SORT_RECORD]: record, ...restProps } = p;
    // dnd-kit matches this id against the SortableContext items, which are strings
    const index = findRecordIndex(
      dataSource,
      record,
      rowKey,
      restProps['data-row-key'],
    ).toString();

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

  // The record is only picked off by DraggableBodyRow, so it is only handed over while that
  // row is the one rc-table renders: it has to survive the merge with components.body, where
  // the user's row replaces it, even when that row is explicitly undefined.
  const rendersDraggableRow =
    typeof components.body === 'object' &&
    components.body.row === DraggableBodyRow;
  const mergeOnRow = useRefFunction((record: T, index?: number) => ({
    ...props.onRow?.(record, index),
    [DRAG_SORT_RECORD]: record,
  }));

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
    onRow: rendersDraggableRow ? mergeOnRow : props.onRow,
  };
}
