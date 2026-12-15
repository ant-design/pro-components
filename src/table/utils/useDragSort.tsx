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
import type { TableProps } from 'antd';
import React, { createContext, useContext, useMemo } from 'react';
import { useRefFunction } from '../../utils';
import type { GetRowKey } from '../../utils/antdTypes';

type TableComponents<T> = NonNullable<TableProps<T>['components']>;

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
export type DragHandleProps<T> = React.HTMLAttributes<HTMLElement> & {
  rowData: T;
  index: number;
};
type BodyRowProps = React.ComponentPropsWithoutRef<'tr'> & {
  'data-row-key': React.Key;
};
type BodyProps = React.ComponentPropsWithoutRef<'tbody'>;
const SortableRow = <T,>(
  props: BodyRowProps & {
    id: string;
    dragSortKey?: string;
    DragHandle: React.FC<DragHandleProps<T>>;
  },
) => {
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
    React.Children.forEach(rest.children, (child, index) => {
      if (
        React.isValidElement<{ record: T; index: number }>(child) &&
        child.key === dragSortKey
      ) {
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
const SortableItemCell = React.memo(
  (props: React.ComponentPropsWithoutRef<'td'> & { dragSortKey?: string }) => {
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
  },
);

export interface UseDragSortOptions<T> {
  dataSource?: T[];
  onDragSortEnd?: (
    beforeIndex: number,
    afterIndex: number,
    newDataSource: T[],
  ) => Promise<void> | void;
  dragSortKey?: string;
  components?: TableComponents<T>;
  onRow?: TableProps<T>['onRow'];
  rowKey: PropertyKey | GetRowKey<T>;
  DragHandle: React.FC<DragHandleProps<T>>;
}

const SortContainer = (p: BodyProps) => <tbody {...p} />;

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
 * Index of the only item `matches` accepts, or -1 when there is none or more than one.
 */
function findUniqueIndex<T>(items: T[], matches: (item: T) => boolean) {
  const found: number[] = [];
  for (let index = 0; index < items.length && found.length < 2; index += 1) {
    if (matches(items[index])) {
      found.push(index);
    }
  }
  return found.length === 1 ? found[0] : -1;
}

/**
 * Finds the position of the record rc-table rendered for a row, or -1 when the row has no
 * record of its own.
 *
 * antd renders a copy of a record while a local filter is active, and a copy of a tree parent
 * whose children it sorted or filtered. The copy keeps the fields of the original, and with a
 * field name as rowKey also the key, so a record that is not in dataSource by reference is
 * looked up by that key. A function rowKey was evaluated with the index inside the current
 * page and can't be evaluated again for the original, so then the fields are compared instead.
 * A copy that matches several records can't be told from them, so it is left out as well.
 */
function findRecordIndex<T extends object>(
  dataSource: T[],
  positions: ReadonlyMap<T, number>,
  record: T | undefined,
  rowKey: PropertyKey | GetRowKey<T>,
  renderedKey: unknown,
) {
  if (!record) return -1;
  const byReference = positions.get(record);
  if (byReference !== undefined) return byReference;
  const copy = record as Record<string, unknown>;
  return typeof rowKey === 'function'
    ? findUniqueIndex(dataSource, (item) => hasSameFields(item, copy))
    : findUniqueIndex(
        dataSource,
        (item) => item?.[rowKey as keyof T] === renderedKey,
      );
}

export function useDragSort<T extends object>(props: UseDragSortOptions<T>): {
  DndContext: (props: React.PropsWithChildren) => React.JSX.Element;
  components: TableComponents<T>;
  onRow: TableProps<T>['onRow'];
} {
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
    const from = Number(active.id);
    const to = Number(over?.id);
    // arrayMove reads a negative index as one counted from the end
    const isRecordPosition = (position: number) =>
      Number.isInteger(position) &&
      position >= 0 &&
      position < dataSource.length;
    if (
      !over ||
      active.id === over.id ||
      !isRecordPosition(from) ||
      !isRecordPosition(to)
    ) {
      return;
    }
    onDragSortEnd?.(from, to, arrayMove<T>(dataSource || [], from, to) || []);
  });

  const { items, positions } = useMemo(() => {
    const positions = new Map<T, number>();
    const items = dataSource.map((row, index) => {
      if (!positions.has(row)) positions.set(row, index);
      return String(index);
    });
    return { items, positions };
  }, [dataSource]);

  const DraggableContainer = useRefFunction((p: BodyProps) => (
    <SortableContext items={items} strategy={verticalListSortingStrategy}>
      <SortContainer {...p} />
    </SortableContext>
  ));

  const DraggableBodyRow = useRefFunction(
    (p: BodyRowProps & { [DRAG_SORT_RECORD]?: T }) => {
      const { [DRAG_SORT_RECORD]: record, ...restProps } = p;
      const position = findRecordIndex(
        dataSource,
        positions,
        record,
        rowKey,
        restProps['data-row-key'],
      );
      // A row without a record of its own, such as a tree child, is neither draggable nor a
      // drop target. It used to get the sortable id -1, which arrayMove read as the last record.
      if (position === -1) {
        return <tr {...restProps} />;
      }
      // dnd-kit matches this id against the SortableContext items, which are strings
      const index = position.toString();

      return (
        <SortableRow
          id={index}
          dragSortKey={dragSortKey}
          DragHandle={DragHandle}
          key={index}
          {...restProps}
        />
      );
    },
  );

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
    () => (contextProps: React.PropsWithChildren) => {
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
