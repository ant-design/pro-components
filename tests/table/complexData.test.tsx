import { ProTable } from '@ant-design/pro-components';
import { fireEvent, render, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useTableSelection } from '../../src/table/useTableSelection';
import {
  getServerFilterResult,
  indexFilterColumns,
} from '../../src/table/utils';
import { calcRowSpanMap } from '../../src/table/utils/mergeCellSpan';

type Row = { key: number | string; title: string; items?: Row[] };

describe('ProTable with grouped columns and tree data', () => {
  it('expands the first requested tree once and respects collapse on refresh', async () => {
    const changed = vi.fn();
    const table = (page: number, controlled = false) => (
      <ProTable<Row>
        pagination={false}
        options={false}
        search={false}
        params={{ page }}
        request={async () => ({
          success: true,
          data: [
            {
              key: 0,
              title: 'Parent ' + page,
              items: [{ key: 'child', title: 'Child ' + page }],
            },
          ],
        })}
        expandable={{
          defaultExpandAllRows: true,
          childrenColumnName: 'items',
          expandedRowKeys: controlled ? [0] : undefined,
          onExpandedRowsChange: changed,
        }}
        columns={[{ dataIndex: 'title' }]}
      />
    );
    const view = render(table(1));
    await view.findByText('Child 1');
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
