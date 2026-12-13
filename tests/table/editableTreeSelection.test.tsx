import type { EditableFormInstance, ProFormInstance } from '../../src';
import { useEditableForm } from '../../src/table/components/EditableTable/useEditableForm';
import {
  act,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react';
import { Form } from 'antd';
import React from 'react';
import { expect, it, vi } from 'vitest';
import { useTableSelection } from '../../src/table/useTableSelection';
import { useEditableArray } from '../../src/utils/useEditableArray';
import { defaultActionRender } from '../../src/utils/useEditableArray/actions';
import {
  editableRowByKey,
  updateEditableRows,
} from '../../src/utils/useEditableArray/rows';
import { flattenColumns } from '../../src/table/utils';

type Row = { id: string; title?: string; items?: Row[] };
const getKey = (row: Row) => row.id;

it('resolves selected rows on enable and refresh while retaining previous pages', () => {
  const first = [{ id: 'a', title: 'old' }];
  const change = vi.fn();
  const keys = ['a', 'b'];
  const { result, rerender } = renderHook(
    ({ enabled, rows }) =>
      useTableSelection(
        enabled ? { selectedRowKeys: keys, onChange: change } : false,
        rows,
        getKey,
      ),
    { initialProps: { enabled: false, rows: first } },
  );
  expect(result.current.rowSelection).toBeUndefined();
  rerender({ enabled: true, rows: first });
  expect(result.current.selectedRows).toEqual(first);
  const updated = [{ id: 'a', title: 'new' }];
  rerender({ enabled: true, rows: updated });
  expect(result.current.selectedRows).toEqual(updated);
  const second = [{ id: 'b', title: 'second' }];
  rerender({ enabled: true, rows: second });
  expect(result.current.selectedRows).toEqual([...updated, ...second]);
  act(() => result.current.onCleanSelected());
  expect(change).toHaveBeenCalledWith([], [], { type: 'none' });
});

it('applies edits to children introduced by the preceding parent edit', () => {
  const data = [{ id: 'p' }];
  const edits = new Map<string, Row>([
    ['p', { id: 'p', items: [{ id: 'c', title: 'old' }] }],
    ['c', { id: 'c', title: 'new' }],
  ]);
  expect(updateEditableRows(data, getKey, 'items', edits)).toEqual([
    { id: 'p', items: [{ id: 'c', title: 'new' }] },
  ]);
  expect(data).toEqual([{ id: 'p' }]);
  expect(updateEditableRows(data, getKey, 'items', new Map())).toBe(data);
});

it('cleans internal keys from a newly inserted subtree without mutating it', () => {
  const child = {
    id: 'c',
    map_row_key: 'c',
    map_row_parentKey: 'p',
    isNewRecord: true,
    items: [{ id: 'g', map_row_key: 'g' }],
  };
  const row = { id: 'p', items: [child] };
  expect(
    editableRowByKey<Row>(
      {
        data: [],
        key: 'p',
        getRowKey: getKey,
        row,
        childrenColumnName: 'items',
      },
      'top',
    ),
  ).toEqual([{ id: 'p', items: [{ id: 'c', items: [{ id: 'g' }] }] }]);
  expect(child.map_row_key).toBe('c');
});

it('keeps the root row for a positional key shared with a child', () => {
  const onChange = vi.fn();
  const dataSource = [{ id: 'parent', items: [{ id: 'child' }] }];
  const { result } = renderHook(() =>
    useEditableArray<Row>({
      tableName: 'rows',
      dataSource,
      getRowKey: (_, index) => index!,
      childrenColumnName: 'items',
      setDataSource: vi.fn(),
      onChange,
    }),
  );
  act(() => {
    result.current.startEditable(0);
  });
  expect(onChange).toHaveBeenCalledWith([0], dataSource[0]);
});

it.each(['Enter', ' '])(
  'saves once with %j and blocks repeat activation until settled',
  async (key) => {
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const onSave = vi.fn(() => pending);
    const parent = vi.fn();
    const { save } = defaultActionRender<Row>(
      { id: 'a' },
      {
        recordKey: 'a',
        onSave,
        saveText: 'Save',
        preEditRowRef: { current: null },
        cancelEditable: vi.fn(),
        onCancel: vi.fn(),
        deletePopconfirmMessage: 'Delete?',
        setEditableRowKeys: vi.fn(),
      },
    );
    const view = render(
      <div onClick={parent}>
        <Form>{save}</Form>
      </div>,
    );
    const button = view.getByRole('button', { name: 'Save' });
    expect(button.tabIndex).toBe(0);
    fireEvent.keyDown(button, { key: 'Tab' });
    fireEvent.keyDown(button, { key, repeat: true });
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.keyDown(button, { key });
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(button.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button);
    fireEvent.keyDown(button, { key });
    await act(async () => {
      finish();
      await pending;
    });
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(parent).not.toHaveBeenCalled();
    expect(button.tabIndex).toBe(0);
  },
);

it('infers leaves at nested column depths', () => {
  const leaves = flattenColumns([
    { header: 'group', children: [{ children: [{ dataIndex: 'title' }] }] },
  ]);
  expect(leaves[0].dataIndex.toUpperCase()).toEqual('TITLE');
});

it('keeps an empty string row key in both read and update paths', () => {
  const editableFormRef = React.createRef<EditableFormInstance<Row>>();
  const original = { id: '', title: 'old' };
  const getFieldValue = vi.fn(() => original);
  const setFieldsValue = vi.fn();
  const formRef = {
    current: { getFieldValue, setFieldsValue } as unknown as ProFormInstance,
  };
  renderHook(() =>
    useEditableForm<Row, {}, 'text'>(
      { editableFormRef },
      [original],
      getKey,
      formRef,
    ),
  );
  expect(editableFormRef.current?.getRowData?.(0)).toBe(original);
  expect(getFieldValue).toHaveBeenCalledWith(['']);
  editableFormRef.current?.setRowData?.('', { title: 'changed' });
  expect(setFieldsValue).toHaveBeenCalledWith({
    '': { id: '', title: 'changed' },
  });
});

it('synchronizes named tables by key while preserving edits through row reordering', () => {
  const draft = { id: 'a', title: 'draft' };
  const server = [{ id: 'b' }, { id: 'a', title: 'old' }];
  const getFieldsValue = vi
    .fn()
    .mockReturnValueOnce({})
    .mockReturnValue({ rows: [draft] });
  const setFieldsValue = vi.fn();
  const formRef = {
    current: { getFieldsValue, setFieldsValue } as unknown as ProFormInstance,
  };
  const { result } = renderHook(() =>
    useEditableForm<Row, {}, 'text'>(
      { name: 'rows', editable: { editableKeys: ['a'] } },
      server,
      getKey,
      formRef,
    ),
  );
  result.current(server);
  expect(setFieldsValue).toHaveBeenLastCalledWith({ rows: server });
  result.current(server);
  expect(setFieldsValue).toHaveBeenLastCalledWith({ rows: [server[0], draft] });
});

it('tracks empty row keys and multiple active cells by business key and position', () => {
  const dataSource = [{ id: '' }, { id: 'b' }];
  const { result } = renderHook(() =>
    useEditableArray<Row>({
      dataSource,
      editableKeys: ['', 'b:title', 'b:date', '1:status'],
      getRowKey: (row, index) => (index === -1 ? row.id : index!),
      setDataSource: vi.fn(),
    }),
  );
  expect(result.current.isEditable(dataSource[0], 0).isRowEditable).toBe(true);
  expect(result.current.isEditable(dataSource[1], 1).cellEditableKeys).toEqual([
    'b:title',
    'b:date',
    '1:status',
  ]);
});
