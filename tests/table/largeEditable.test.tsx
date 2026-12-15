import type {
  ProColumns,
  ProFieldRequestData,
  ProTableProps,
  RequestOptionsType,
  SearchTransformKeyFn,
} from '@ant-design/pro-components';
import {
  EditableProTable,
  ProForm,
  type EditableFormInstance,
} from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  editableRowByKey,
  useEditableArray,
} from '../../src/utils/useEditableArray';

type Row = { id: string; title: string };
const rows = Array.from({ length: 1000 }, (_, i) => ({
  id: 'id-' + i,
  title: 'row-' + i,
}));
const keys = rows.map((row) => row.id);
afterEach(cleanup);

describe('1000 editable records', () => {
  it('merges a full form snapshot in a linear number of row key reads', async () => {
    const getRowKey = vi.fn((row: Row) => row.id);
    const onValuesChange = vi.fn();
    const { result } = renderHook(() =>
      useEditableArray<Row>({
        dataSource: rows,
        getRowKey,
        type: 'multiple',
        editableKeys: keys,
        onValuesChange,
        setDataSource: vi.fn(),
      }),
    );
    getRowKey.mockClear();
    const values = Object.fromEntries(
      rows.map((row) => [row.id, { title: 'edited ' + row.title }]),
    );
    result.current.onValuesChange({ 'id-999': values['id-999'] }, values);
    await waitFor(() => expect(onValuesChange).toHaveBeenCalledOnce());
    const [record, next] = onValuesChange.mock.calls[0];
    expect(next).toHaveLength(1000);
    expect(next[0]).toEqual({ id: 'id-0', title: 'edited row-0' });
    expect(record).toEqual({ id: 'id-999', title: 'edited row-999' });
    expect(rows[999].title).toBe('row-999');
    expect(getRowKey.mock.calls.length).toBeLessThanOrEqual(4000);
  });
  it('keeps 1000 siblings in order when adding and removing nested rows', () => {
    type TreeRow = Row & { nodes?: TreeRow[] };
    const parent = { id: 'root', title: 'Root', nodes: rows };
    const getRowKey = (record: TreeRow) => record.id;
    const row = { id: 'new', title: 'first', map_row_parentKey: parent.id };
    const added = editableRowByKey<TreeRow>(
      {
        data: [parent],
        row,
        key: row.id,
        childrenColumnName: 'nodes',
        getRowKey,
      },
      'top',
    );
    expect(added[0].nodes).toHaveLength(1001);
    expect(added[0].nodes?.[0]).toEqual({ id: 'new', title: 'first' });
    const removed = editableRowByKey<TreeRow>(
      { data: added, row, key: row.id, childrenColumnName: 'nodes', getRowKey },
      'delete',
    );
    expect(removed).toEqual([parent]);
    expect(parent.nodes).toHaveLength(1000);
  });

  it('indexes named rows once and refreshes the index after reordering', () => {
    const getRowKey = vi.fn((row: Row) => row.id);
    const { result, rerender } = renderHook(
      (dataSource: Row[]) =>
        useEditableArray<Row>({
          dataSource,
          getRowKey,
          tableName: 'rows',
          editableKeys: keys,
          setDataSource: vi.fn(),
        }),
      { initialProps: rows },
    );
    for (const [i, row] of rows.entries())
      expect(result.current.getRealIndex(row)).toBe(i);
    expect(getRowKey.mock.calls.length).toBeLessThanOrEqual(3000);
    rerender([...rows].reverse());
    expect(result.current.getRealIndex(rows[999])).toBe(0);
  });
  it('edits the viewport and validates the last unmounted row', async () => {
    const initial = rows.map((r, i) => (i === 999 ? { ...r, title: '' } : r));
    const ref = createRef<EditableFormInstance<Row>>();
    const { container } = render(
      <ProForm initialValues={{ rows: initial }} submitter={false}>
        <EditableProTable<Row>
          rowKey="id"
          name="rows"
          editableFormRef={ref}
          virtual
          scroll={{ x: 600, y: 160 }}
          recordCreatorProps={false}
          editable={{ type: 'multiple', editableKeys: keys }}
          columns={[
            {
              title: 'Title',
              dataIndex: 'title',
              formItemProps: { rules: [{ required: true }] },
            },
          ]}
        />
      </ProForm>,
    );
    await waitFor(() =>
      expect(container.querySelector('.ant-table input')).toBeTruthy(),
    );
    expect(container.querySelectorAll('.ant-table input').length).toBeLessThan(
      50,
    );
    fireEvent.change(container.querySelector('.ant-table input')!, {
      target: { value: 'changed' },
    });
    await waitFor(() =>
      expect(ref.current?.getRowData?.('id-0')?.title).toBe('changed'),
    );
    await expect(
      ref.current!.validateFields([['id-999', 'title']]),
    ).rejects.toMatchObject({
      errorFields: [{ name: ['rows', '999', 'title'] }],
    });
  });
});

it('propagates record, cell, request and transform types through public callbacks', () => {
  type Table = ProTableProps<Row, { page: number }>;
  type Column = ProColumns<Row, 'text', string>;
  type Option = RequestOptionsType<{ region: string }>;
  expectTypeOf<Option['region']>().toEqualTypeOf<string>();
  expectTypeOf<
    NonNullable<Option['options']>[number]['region']
  >().toEqualTypeOf<string>();
  type Request = ProFieldRequestData<
    { query: string },
    { active: boolean },
    { value: number; label: string }
  >;
  expectTypeOf<NonNullable<Table['postData']>>().toEqualTypeOf<
    (data: Row[]) => Row[]
  >();
  expectTypeOf<NonNullable<Column['renderText']>>()
    .parameter(0)
    .toEqualTypeOf<string>();
  expectTypeOf<NonNullable<Column['transform']>>()
    .parameter(2)
    .toEqualTypeOf<Row>();
  expectTypeOf<NonNullable<Column['formItemRender']>>()
    .parameter(1)
    .toMatchTypeOf<{ value?: string; record?: Row }>();
  expectTypeOf<Request>().parameter(1).toEqualTypeOf<{ active: boolean }>();
  expectTypeOf<Request>().returns.resolves.toEqualTypeOf<
    { value: number; label: string }[]
  >();
  expectTypeOf<
    SearchTransformKeyFn<string, Row, number>
  >().returns.toEqualTypeOf<number>();
});
