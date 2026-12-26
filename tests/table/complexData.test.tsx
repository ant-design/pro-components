import { ProTable } from '@ant-design/pro-components';
import {
  act,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import useFetchData from '../../src/table/useFetchData';
import { useTableSelection } from '../../src/table/useTableSelection';
import {
  getServerFilterResult,
  indexFilterColumns,
} from '../../src/table/utils';
import { calcRowSpanMap } from '../../src/table/utils/mergeCellSpan';

type Row = { key: number | string; title: string; items?: Row[] };

describe('ProTable with grouped columns and tree data', () => {
  it('commits a controlled refresh once without leaking stale rows when control is released', async () => {
    const onDataSourceChange = vi.fn();
    const renderCount = vi.fn();
    const initial = [{ key: 1, title: 'default' }];
    const { result, rerender } = renderHook(
      (dataSource: Row[] | undefined) => {
        renderCount();
        return useFetchData<Row>(undefined, initial, {
          dataSource,
          manual: true,
          pageInfo: false,
          loading: false,
          onDataSourceChange,
        });
      },
      { initialProps: undefined as Row[] | undefined },
    );
    expect(result.current.dataSource).toBe(initial);
    const first = [{ key: 2, title: 'first' }];
    rerender(first);
    renderCount.mockClear();
    const next = [{ key: 2, title: 'updated' }];
    rerender(next);
    expect(result.current.dataSource).toBe(next);
    expect(renderCount).toHaveBeenCalledTimes(1);
    await act(async () => result.current.setDataSource(first));
    expect(onDataSourceChange).toHaveBeenCalledTimes(1);
    expect(onDataSourceChange).toHaveBeenCalledWith(first);
    expect(result.current.dataSource).toBe(next);
    rerender(undefined);
    expect(result.current.dataSource).toBeUndefined();
    await act(async () => result.current.setDataSource(next));
    expect(result.current.dataSource).toBe(next);
    expect(onDataSourceChange).toHaveBeenCalledTimes(2);
  });

  it('expands the first requested tree once and respects collapse on refresh', async () => {
    const changed = vi.fn();
    const table = (page: number, controlled = false) => (
      <ProTable<Row>
        pagination={false}
        options={false}
        search={false}
        params={{ page }}
        childrenColumnName="items"
        request={async () => ({
          success: true,
          data: [
            {
              key: 0,
              title: 'Parent ' + page,
              items: [
                {
                  key: 'child',
                  title: 'Child ' + page,
                  items: [{ key: 'leaf', title: 'Leaf ' + page }],
                },
              ],
            },
          ],
        })}
        expandable={{
          defaultExpandAllRows: true,
          expandedRowKeys: controlled ? [0] : undefined,
          onExpandedRowsChange: changed,
        }}
        columns={[{ dataIndex: 'title' }]}
      />
    );
    const view = render(table(1));
    await view.findByText('Leaf 1');
    expect(changed).not.toHaveBeenCalled();
    fireEvent.click(
      view.container.querySelector('.ant-table-row-expand-icon-expanded')!,
    );
    await waitFor(() => expect(view.queryByText('Child 1')).toBeNull());
    expect(changed).toHaveBeenCalledTimes(1);
    view.rerender(table(2));
    await view.findByText('Parent 2');
    expect(view.queryByText('Child 2')).toBeNull();
    view.rerender(table(2, true));
    await view.findByText('Child 2');
    view.unmount();
  });

  it('does not read every collapsed child once per visible column', () => {
    const items = Array.from({ length: 100 }, (_, i) => ({
      key: i,
      title: 'child',
    }));
    const rowKey = vi.fn((row: Row) => row.key);
    const view = render(
      <ProTable<Row>
        rowKey={rowKey}
        pagination={false}
        options={false}
        search={false}
        expandable={{ childrenColumnName: 'items' }}
        dataSource={[{ key: 'parent', title: 'Parent', items }]}
        columns={[
          {
            title: 'Group',
            children: Array.from({ length: 32 }, (_, i) => ({
              key: 'title' + i,
              dataIndex: 'title',
              ellipsis: true,
            })),
          },
        ]}
      />,
    );
    expect(view.getAllByText('Parent')).toHaveLength(32);
    expect(
      rowKey.mock.calls.filter(([row]) => row.title === 'child').length,
    ).toBeLessThan(items.length * 5);
    view.unmount();
  });

  it('resolves the default key of a selected descendant in the alert', () => {
    const view = render(
      <ProTable<Row>
        pagination={false}
        options={false}
        search={false}
        expandable={{ childrenColumnName: 'items' }}
        dataSource={[
          { key: 1, title: 'Parent', items: [{ key: 0, title: 'Child' }] },
        ]}
        rowSelection={{ selectedRowKeys: [0] }}
        tableAlertRender={({ selectedRows }) => (
          <span>Selected {selectedRows[0]?.title}</span>
        )}
        columns={[{ dataIndex: 'title' }]}
      />,
    );
    expect(view.getByText('Selected Child')).toBeTruthy();
    view.unmount();
  });

  it('retains a checked record if onChange switches pages or selection is temporarily hidden', () => {
    const first = [{ key: 0, title: 'first' }];
    const second = [{ key: 1, title: 'second' }];
    const { result, rerender } = renderHook(
      (enabled: boolean) => {
        const [page, setPage] = useState(first);
        const [keys, setKeys] = useState<React.Key[]>([]);
        return useTableSelection(
          enabled
            ? {
                selectedRowKeys: keys,
                preserveSelectedRowKeys: true,
                onChange(next) {
                  setKeys(next);
                  setPage(second);
                },
              }
            : false,
          page,
          (row) => row.key,
        );
      },
      { initialProps: true },
    );
    act(() =>
      result.current.rowSelection?.onChange?.([0], first, { type: 'single' }),
    );
    expect(result.current.selectedRows).toEqual(first);
    rerender(false);
    expect(result.current.selectedRows).toEqual([]);
    rerender(true);
    expect(result.current.selectedRows).toEqual(first);
  });

  it('keeps a pending selection across a separate controlled page commit', () => {
    const first = [{ key: 1, title: 'first' }];
    const second = [{ key: 2, title: 'second' }];
    const { result, rerender } = renderHook(
      ({ data, keys }: { data: Row[]; keys: number[] }) =>
        useTableSelection(
          { selectedRowKeys: keys, preserveSelectedRowKeys: true },
          data,
          (row) => row.key,
        ),
      { initialProps: { data: first, keys: [] as number[] } },
    );
    act(() =>
      result.current.rowSelection?.onChange?.([1], first, { type: 'single' }),
    );
    rerender({ data: second, keys: [] });
    expect(result.current.selectedRows).toEqual([]);
    rerender({ data: second, keys: [1] });
    expect(result.current.selectedRows).toEqual(first);
    rerender({ data: second, keys: [] });
    rerender({ data: second, keys: [1] });
    expect(result.current.selectedRows).toEqual([]);
  });

  it('retains refreshed versions of selected and pending rows after a page switch', () => {
    const first = [
      { key: 0, title: 'old' },
      { key: 1, title: 'pending' },
    ];
    const updated = first.map((row) => ({
      ...row,
      title: row.title + ' updated',
    }));
    const { result, rerender } = renderHook(
      ({ data, keys }: { data: Row[]; keys: number[] }) =>
        useTableSelection(
          { selectedRowKeys: keys, preserveSelectedRowKeys: true },
          data,
          (row) => row.key,
        ),
      { initialProps: { data: first, keys: [0] } },
    );
    act(() =>
      result.current.rowSelection?.onChange?.([0, 1], first, {
        type: 'single',
      }),
    );
    rerender({ data: updated, keys: [0] });
    rerender({ data: [], keys: [0] });
    expect(result.current.selectedRows).toEqual([updated[0]]);
    rerender({ data: [], keys: [0, 1] });
    expect(result.current.selectedRows).toEqual(updated);
  });

  it('lazily indexes a page once, preserving only selected records in key order', () => {
    const rows: Row[] = Array.from({ length: 10000 }, (_, key) => ({
      key,
      title: 'row',
    }));
    const child = { key: '0', title: 'child' };
    rows[10].items = [child];
    const getKey = vi.fn((row: Row) => row.key);
    const { result, rerender } = renderHook(
      ({ data, keys }: { data: Row[]; keys: React.Key[] }) =>
        useTableSelection(
          { selectedRowKeys: keys, preserveSelectedRowKeys: true },
          data,
          getKey,
          'items',
        ),
      { initialProps: { data: rows, keys: [] as React.Key[] } },
    );
    expect(getKey).not.toHaveBeenCalled();
    rerender({ data: rows, keys: ['0', 0] });
    expect(result.current.selectedRows).toEqual([child, rows[0]]);
    expect(getKey).toHaveBeenCalledTimes(10001);
    rerender({ data: rows, keys: [0, '0'] });
    expect(getKey).toHaveBeenCalledTimes(10001);
    const next = [{ key: 0, title: 'new' }];
    rerender({ data: next, keys: ['0', 0, 999] });
    expect(result.current.selectedRows).toEqual([child, next[0]]);
    rerender({ data: next, keys: [] });
    rerender({ data: next, keys: ['0', 0] });
    expect(result.current.selectedRows).toEqual(next);
  });

  it('reads each filter path once and maps explicit keys back to request fields', () => {
    let reads = 0;
    const columns = Array.from({ length: 500 }, (_, i) => ({
      key: 'filter-' + i,
      filters: true,
      get dataIndex() {
        reads++;
        return ['group', String(i)];
      },
    }));
    const index = indexFilterColumns(columns);
    const filters = Object.fromEntries(columns.map(({ key }, i) => [key, [i]]));
    expect(Object.keys(getServerFilterResult(filters, index))).toHaveLength(
      500,
    );
    expect(
      getServerFilterResult({ 'filter-0': [0], missing: [1] }, index),
    ).toEqual({ 'group,0': [0] });
    expect(reads).toBe(500);
    expect(
      getServerFilterResult({ local: [1], direct: null, 0: [0] }, [
        { key: 'local', dataIndex: 'direct', filters: true, onFilter: true },
        { dataIndex: 'direct', filters: true },
        { key: 0, dataIndex: 'other', filters: true },
      ]),
    ).toEqual({ direct: null, other: [0] });
  });

  it('keeps active filters when several columns target one field', () => {
    const columns = [
      { key: 'status', dataIndex: 'status', filters: true },
      { key: 'alias', dataIndex: 'status', filters: true },
    ];
    expect(
      getServerFilterResult({ status: [1], alias: null }, columns),
    ).toEqual({ status: [1] });
    expect(getServerFilterResult({ alias: [2], status: [1] }, columns)).toEqual(
      { status: [1] },
    );
    expect(
      getServerFilterResult({ status: null, alias: [2] }, columns),
    ).toEqual({ status: [2] });
  });

  it('keeps resets and changes on aliases regardless of the order returned by antd', () => {
    const columns = ['status', 'alias'].map((key) => ({
      key,
      dataIndex: 'status',
      filters: true,
      filteredValue: [1],
    }));
    expect(
      getServerFilterResult({ status: null, alias: [1] }, columns),
    ).toEqual({ status: null });
    expect(
      getServerFilterResult({ status: [1], alias: null }, columns),
    ).toEqual({ status: null });
    expect(getServerFilterResult({ alias: [2], status: [1] }, columns)).toEqual(
      { status: [2] },
    );
  });

  it('keeps active filters and their original value types on unrelated page changes', () => {
    const direct = {
      key: 'status',
      dataIndex: 'status',
      filters: true,
      filteredValue: [1],
    };
    const alias = { ...direct, key: 'alias' };
    const columns = [direct, alias];
    expect(
      getServerFilterResult({ status: [1], alias: ['1'] }, columns),
    ).toEqual({ status: [1] });
    expect(
      getServerFilterResult({ alias: [1], status: null }, [
        { ...direct, filteredValue: null },
        alias,
      ]),
    ).toEqual({ status: [1] });
    expect(
      getServerFilterResult({ status: null, alias: [1] }, [
        { ...direct, filteredValue: null },
        alias,
      ]),
    ).toEqual({ status: [1] });
  });

  it('reads every merged field and editable boundary once per row', () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({
      group: i >> 2,
      value: 1,
    }));
    const value = vi.fn((row: (typeof rows)[number]) => row.value);
    const boundary = vi.fn((_: (typeof rows)[number], i: number) => i === 2);
    const map = calcRowSpanMap(
      rows,
      [
        { key: 'group', getValue: (row) => row.group },
        { key: 'value', getValue: value },
      ],
      boundary,
    );
    expect(value).toHaveBeenCalledTimes(rows.length);
    expect(boundary).toHaveBeenCalledTimes(rows.length);
    expect(map.get('value')?.byIndex?.slice(0, 8)).toEqual([
      2, 0, 1, 1, 4, 0, 0, 0,
    ]);
  });
});
