import type { ParamsType } from '../../../provider';
import { useRefFunction } from '../../../utils';
import type { DragSortProps } from '../DragSortTable';
import type { EditableProTableProps } from './types';

export function useMoveRecord<T>(
  setValue: (rows: T[]) => void,
  syncForm: (rows: T[]) => void,
  onChange: EditableProTableProps<T, ParamsType>['onChange'],
  onDragSortEnd: DragSortProps<T>['onDragSortEnd'],
) {
  return useRefFunction(
    async (beforeIndex: number, afterIndex: number, rows: T[]) => {
      setValue(rows);
      syncForm(rows);
      onChange?.(rows);
      await onDragSortEnd?.(beforeIndex, afterIndex, rows);
    },
  );
}
