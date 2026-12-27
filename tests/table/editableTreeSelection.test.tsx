import type { EditableFormInstance, ProFormInstance } from '../../src';
import { useEditableForm } from '../../src/table/components/EditableTable/useEditableForm';
import {
  act,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react';
import type { FormInstance } from 'antd';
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

it('merges changes at the empty key and remembers each editing snapshot', async () => {
  const first = { id: '', title: 'initial' };
  const second = { id: 'b', title: 'other' };
  const dataSource = [first, second];
  const onValuesChange = vi.fn();
  const onCancel = vi.fn();
  const { result } = renderHook(() =>
    useEditableArray<Row>({
      type: 'multiple',
      dataSource,
      getRowKey: getKey,
      onCancel,
      onValuesChange,
      setDataSource: vi.fn(),
    }),
  );
  act(() => {
    result.current.startEditable('');
  });
  act(() => {
    result.current.startEditable('b');
  });
  const values = { '': { title: 'new' } };
  result.current.onValuesChange(values, values);
  const updated = { id: '', title: 'new' };
  await waitFor(() =>
    expect(onValuesChange).toHaveBeenCalledWith(updated, [updated, second]),
  );
  await act(async () => {
    await result.current.cancelEditable('');
  });
  expect(onCancel).toHaveBeenCalledWith('', first, first, undefined);
  expect(result.current.editableKeys).toEqual(['b']);
});

it('saves the requested business key after a named table reorders its rows', async () => {
  const onSave = vi.fn(async () => false);
  const a = { id: 'a', title: 'A' };
  const b = { id: 'b', title: 'B' };
  function Table({ rows }: { rows: Row[] }) {
    const edit = useEditableArray<Row>({
      type: 'multiple',
      dataSource: rows,
      editableKeys: ['a', 'b'],
      getRowKey: (row, index) => (index === -1 ? row.id : String(index)),
      tableName: 'rows',
      onSave,
      setDataSource: vi.fn(),
    });
    return (
      <Form>
        {rows.map((row, index) => (
          <div key={row.id}>{edit.actionRender({ ...row, index })}</div>
        ))}
        <button type="button" onClick={() => edit.saveEditable('a')}>
          Save A
        </button>
      </Form>
    );
  }
  const view = render(<Table rows={[a, b]} />);
  view.rerender(<Table rows={[b, a]} />);
  fireEvent.click(view.getByText('Save A'));
  await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  expect(onSave.mock.calls[0]).toEqual([
    '1',
    expect.objectContaining(a),
    expect.objectContaining(a),
    undefined,
  ]);
});

it('keeps the saved form value while cancel restores only the other row', async () => {
  const rows = [
    { id: '0', title: 'old' },
    { id: '1', title: 'second' },
  ];
  const onCancel = vi.fn();
  const setDataSource = vi.fn();
  const formRef = React.createRef<FormInstance>();
  function Table() {
    const [form] = Form.useForm();
    const edit = useEditableArray<Row>({
      form,
      type: 'multiple',
      dataSource: rows,
      getRowKey: getKey,
      tableName: 'rows',
      onCancel,
      setDataSource,
    });
    return (
      <Form form={form} ref={formRef} initialValues={{ rows }}>
        {rows.map((row, index) => (
          <div key={row.id}>
            <Form.Item name={['rows', index, 'title']}>
              <input aria-label={row.id} />
            </Form.Item>
            <button type="button" onClick={() => edit.startEditable(row.id)}>
              Edit {row.id}
            </button>
            {edit.isEditable(row).isEditable
              ? edit.actionRender({ ...row, index })
              : null}
          </div>
        ))}
        <button type="button" onClick={() => edit.saveEditable('0')}>
          Save first
        </button>
        <button type="button" onClick={() => edit.cancelEditable('1')}>
          Cancel second
        </button>
      </Form>
    );
  }
  const view = render(<Table />);
  fireEvent.click(view.getByText('Edit 0'));
  fireEvent.click(view.getByText('Edit 1'));
  fireEvent.change(view.getByLabelText('0'), { target: { value: 'new' } });
  fireEvent.change(view.getByLabelText('1'), { target: { value: 'draft' } });
  fireEvent.click(view.getByText('Save first'));
  await waitFor(() => expect(setDataSource).toHaveBeenCalledOnce());
  expect(setDataSource.mock.calls[0][0][0].title).toBe('new');
  expect(onCancel).not.toHaveBeenCalled();
  expect(formRef.current?.getFieldValue(['rows', 0, 'title'])).toBe('new');
  fireEvent.click(view.getByText('Cancel second'));
  await waitFor(() =>
    expect(formRef.current?.getFieldValue(['rows', 1, 'title'])).toBe('second'),
  );
  expect(formRef.current?.getFieldValue(['rows', 0, 'title'])).toBe('new');
  expect(onCancel).toHaveBeenCalledOnce();
});

it('discards the unnamed table draft after save so re-editing uses refreshed data', async () => {
  const formRef = React.createRef<FormInstance>();
  const onCancel = vi.fn();
  const setDataSource = vi.fn();
  function Table({ title }: { title: string }) {
    const [form] = Form.useForm();
    const row = { id: 'a', title };
    const edit = useEditableArray<Row>({
      form,
      dataSource: [row],
      getRowKey: getKey,
      onCancel,
      setDataSource,
    });
    return (
      <Form form={form} ref={formRef}>
        <button type="button" onClick={() => edit.startEditable(row.id)}>
          Edit
        </button>
        {edit.isEditable(row).isEditable && (
          <>
            <Form.Item name={['a', 'title']} initialValue={title}>
              <input aria-label="title" />
            </Form.Item>
            {edit.actionRender({ ...row, index: 0 })}
            <button type="button" onClick={() => edit.saveEditable(row.id)}>
              Save row
            </button>
          </>
        )}
      </Form>
    );
  }
  const view = render(<Table title="old" />);
  fireEvent.click(view.getByText('Edit'));
  fireEvent.change(view.getByLabelText('title'), {
    target: { value: 'draft' },
  });
  fireEvent.click(view.getByText('Save row'));
  await waitFor(() => expect(view.queryByLabelText('title')).toBeNull());
  expect(setDataSource.mock.calls[0][0][0].title).toBe('draft');
  expect(formRef.current?.getFieldValue(['a', 'title'])).toBeUndefined();
  expect(onCancel).not.toHaveBeenCalled();
  view.rerender(<Table title="canonical" />);
  fireEvent.click(view.getByText('Edit'));
  expect(view.getByDisplayValue('canonical')).toBeTruthy();
});
