import { MenuOutlined } from '@ant-design/icons';
import { DragSortTable } from '@ant-design/pro-components';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import type { HTMLAttributes } from 'react';
import { act } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { DRAG_SORT_AUTO_SCROLL } from '../../src/table/utils/useDragSort';
import { waitForWaitTime } from '../util';

const height = 20;
const width = 100;
const offsetHeight = 'offsetHeight';
const offsetWidth = 'offsetWidth';
/*
  el.getBoundingClientRect mock
*/
const mockGetBoundingClientRect = (element: Element, index: number) =>
  vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => ({
    bottom: 0,
    height,
    left: 0,
    right: 0,
    top: index * height,
    width,
    x: 0,
    y: index * height,
    toJSON: () => ({}),
  }));

/**
 * Drag the row that owns the `handleIndex`-th drag handle up by `rows` rows.
 * PointerSensor only reacts to pointer events and listens for move / up on the document.
 * Collision detection measures the rows (`tr`) rather than the handles.
 */
async function dragRowUp(
  container: HTMLElement,
  handleIndex: number,
  rows = 1,
) {
  container
    .querySelectorAll('tbody tr[data-row-key]')
    .forEach((row, index) => mockGetBoundingClientRect(row, index));
  const handle = container.querySelectorAll('.ant-pro-table-drag-icon')[
    handleIndex
  ];
  const init = {
    button: 0,
    clientX: 100,
    clientY: 100,
    isPrimary: true,
    pointerId: 1,
    pointerType: 'mouse',
  };
  const target = { ...init, clientY: 100 - height * 0.75 * rows };
  const steps = [
    () => fireEvent.pointerDown(handle, init),
    () => fireEvent.pointerMove(document, target),
    () => fireEvent.pointerUp(document, target),
  ];
  for (const fire of steps) {
    await act(async () => {
      fire();
      await waitForWaitTime(100);
    });
  }
}

afterEach(() => {
  cleanup();
});

describe('dragSort', () => {
  it('🐛 #9255 disables page auto-scroll outside the drag container', () => {
    expect(DRAG_SORT_AUTO_SCROLL).toBe(false);
  });

  const originalOffsetHeight = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    offsetHeight,
  );
  const originalOffsetWidth = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    offsetWidth,
  );

  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, offsetHeight, {
      configurable: true,
      value: height,
    });
    Object.defineProperty(HTMLElement.prototype, offsetWidth, {
      configurable: true,
      value: width,
    });
  });

  afterAll(() => {
    Object.defineProperty(
      HTMLElement.prototype,
      offsetHeight,
      originalOffsetHeight!,
    );
    Object.defineProperty(
      HTMLElement.prototype,
      offsetWidth,
      originalOffsetWidth!,
    );
  });

  const rows = [
    { key: 'A', code: 'order-1', order: { id: 'first' } },
    { key: 'B', code: 'order-2', order: { id: 'second' } },
  ];
  const orderKey = (row: (typeof rows)[number]) => row.order.id;
  it.each([
    { name: 'functional', rowKey: orderKey, keys: ['first', 'second'] },
    { name: 'configured', configKey: 'code', keys: ['order-1', 'order-2'] },
    { name: 'default', keys: ['A', 'B'] },
  ])(
    'maps $name row keys to their sortable positions',
    ({ rowKey, configKey, keys }) => {
      const { container } = render(
        <ConfigProvider table={{ rowKey: configKey }}>
          <DragSortTable
            rowKey={rowKey}
            dragSortKey="sort"
            columns={[{ dataIndex: 'sort', title: 'Sort' }]}
            dataSource={rows}
            search={false}
            pagination={false}
            toolBarRender={false}
          />
        </ConfigProvider>,
      );
      const tableRows = Array.from(
        container.querySelectorAll('tbody tr[data-row-key]'),
      );
      expect(tableRows.map((row) => row.getAttribute('data-row-key'))).toEqual(
        keys,
      );
      expect(tableRows.map((row) => row.id)).toEqual(['0', '1']);
    },
  );

  it('🔥 [dragSort] sorts by record when rowKey is a function', async () => {
    const onDragSortEnd = vi.fn();
    const { container } = render(
      <DragSortTable
        rowKey={orderKey}
        dragSortKey="sort"
        columns={[{ dataIndex: 'sort', title: 'Sort' }]}
        dataSource={rows}
        onDragSortEnd={onDragSortEnd}
        search={false}
        pagination={false}
        toolBarRender={false}
      />,
    );

    await dragRowUp(container, 1);

    expect(onDragSortEnd).toHaveBeenCalledWith(1, 0, [rows[1], rows[0]]);
  });

  it('🐛 [dragSort] moves the dragged records when rowKey reads the index', async () => {
    // rc-table 调用函数式 rowKey 时传入的是当前页内的下标：第 2 页的 C、D 与第 1 页的
    // A、B 得到相同的 key，按 key 反查会移动成 A、B
    const onDragSortEnd = vi.fn();
    const dataSource = ['A', 'B', 'C', 'D'].map((name) => ({ name }));
    const { container } = render(
      <DragSortTable
        rowKey={(_row: (typeof dataSource)[number], index?: number) =>
          `row-${index}`
        }
        dragSortKey="sort"
        columns={[{ dataIndex: 'sort', title: 'Sort' }]}
        dataSource={dataSource}
        pagination={{ defaultCurrent: 2, defaultPageSize: 2 }}
        onDragSortEnd={onDragSortEnd}
        search={false}
        toolBarRender={false}
      />,
    );
    // 第 2 页只渲染 C、D
    expect(container.querySelectorAll('tbody tr[data-row-key]')).toHaveLength(
      2,
    );

    await dragRowUp(container, 1);

    expect(onDragSortEnd).toHaveBeenCalledWith(3, 2, [
      dataSource[0],
      dataSource[1],
      dataSource[3],
      dataSource[2],
    ]);
  });

  it.each([
    { name: 'a field name', rowKey: 'key' },
    { name: 'a function', rowKey: (row: { key: string }) => row.key },
  ])(
    '🔥 [dragSort] sorts by the original record while a local filter is active and rowKey is $name',
    async ({ rowKey }) => {
      // antd 在本地过滤后渲染的是记录的副本，副本不在 dataSource 里
      const onDragSortEnd = vi.fn();
      const dataSource = [
        { name: 'C', key: 'c' },
        { name: 'A', key: 'a' },
        { name: 'B', key: 'b' },
      ];
      const { container } = render(
        <DragSortTable
          rowKey={rowKey}
          dragSortKey="sort"
          columns={[
            { dataIndex: 'sort', title: 'Sort' },
            {
              dataIndex: 'name',
              title: 'Name',
              filters: [
                { text: 'A', value: 'A' },
                { text: 'B', value: 'B' },
              ],
              onFilter: (value, row) => row.name === value,
              filteredValue: ['A', 'B'],
            },
          ]}
          dataSource={dataSource}
          onDragSortEnd={onDragSortEnd}
          search={false}
          pagination={false}
          toolBarRender={false}
        />,
      );
      // 过滤后只剩 A、B，它们在 dataSource 里是第 1、2 条
      expect(
        Array.from(container.querySelectorAll('tbody tr[data-row-key]')).map(
          (row) => row.id,
        ),
      ).toEqual(['1', '2']);

      await dragRowUp(container, 1);

      expect(onDragSortEnd).toHaveBeenCalledWith(2, 1, [
        dataSource[0],
        dataSource[2],
        dataSource[1],
      ]);
    },
  );

  it('🔥 [dragSort] locates tree parents that antd copies while sorting', () => {
    const { container } = render(
      <DragSortTable
        rowKey="key"
        dragSortKey="sort"
        columns={[
          { dataIndex: 'sort', title: 'Sort' },
          {
            dataIndex: 'name',
            title: 'Name',
            sorter: (a, b) => a.name.localeCompare(b.name),
            sortOrder: 'ascend',
          },
        ]}
        dataSource={[
          { name: 'P2', key: 'p2', children: [{ name: 'c1', key: 'c1' }] },
          { name: 'P1', key: 'p1', children: [{ name: 'c2', key: 'c2' }] },
        ]}
        expandable={{ defaultExpandAllRows: true }}
        search={false}
        pagination={false}
        toolBarRender={false}
      />,
    );
    // antd 排序时会复制带 children 的父记录。排序后 P1 在前，两个父行仍指向 dataSource
    // 里的第 1、0 条；子行不在 dataSource 顶层，不参与排序
    expect(
      Array.from(container.querySelectorAll('tbody tr[data-row-key]')).map(
        (row) => `${row.getAttribute('data-row-key')}:${row.id}`,
      ),
    ).toEqual(['p1:1', 'c2:', 'p2:0', 'c1:']);
  });

  it('🔥 [dragSort] keeps tree children out of sorting', async () => {
    const onDragSortEnd = vi.fn();
    const dataSource = [
      { name: 'P1', key: 'p1', children: [{ name: 'c1', key: 'c1' }] },
      { name: 'P2', key: 'p2', children: [{ name: 'c2', key: 'c2' }] },
      { name: 'P3', key: 'p3', children: [{ name: 'c3', key: 'c3' }] },
    ];
    const { container } = render(
      <DragSortTable
        rowKey="key"
        dragSortKey="sort"
        columns={[
          { dataIndex: 'sort', title: 'Sort' },
          { dataIndex: 'name', title: 'Name' },
        ]}
        dataSource={dataSource}
        expandable={{ defaultExpandAllRows: true }}
        onDragSortEnd={onDragSortEnd}
        search={false}
        pagination={false}
        toolBarRender={false}
      />,
    );
    // 子行没有把手，也不是投放目标。此前它们的排序 id 是 -1，而 arrayMove 把 -1
    // 当成最后一条记录
    expect(
      Array.from(container.querySelectorAll('tbody tr[data-row-key]')).map(
        (row) => `${row.getAttribute('data-row-key')}:${row.id}`,
      ),
    ).toEqual(['p1:0', 'c1:', 'p2:1', 'c2:', 'p3:2', 'c3:']);
    expect(container.querySelectorAll('.ant-pro-table-drag-icon')).toHaveLength(
      3,
    );

    // 把 P2 往上拖一行，落点在子行 c1 上
    await dragRowUp(container, 1);
    expect(onDragSortEnd).not.toHaveBeenCalled();

    // 父行之间仍可排序：把 P3 拖到 P2 上方要跨过一行子行
    await dragRowUp(container, 2, 2);
    expect(onDragSortEnd).toHaveBeenCalledWith(2, 1, [
      dataSource[0],
      dataSource[2],
      dataSource[1],
    ]);
  });

  it.each([
    { name: 'a field name', rowKey: 'key' },
    { name: 'a function', rowKey: (row: { key: string }) => row.key },
  ])(
    '🔥 [dragSort] leaves out copies that match several records when rowKey is $name',
    ({ rowKey }) => {
      // antd 在本地过滤后渲染记录的副本。字段完全相同的记录复制之后分不清，
      // 分不清的行不参与排序
      const { container } = render(
        <DragSortTable
          rowKey={rowKey}
          dragSortKey="sort"
          columns={[
            { dataIndex: 'sort', title: 'Sort' },
            {
              dataIndex: 'name',
              title: 'Name',
              filters: [
                { text: 'X', value: 'X' },
                { text: 'A', value: 'A' },
              ],
              onFilter: (value, row) => row.name === value,
              filteredValue: ['X', 'A'],
            },
          ]}
          dataSource={[
            { name: 'X', key: 'x' },
            { name: 'A', key: 'a' },
            { name: 'X', key: 'x' },
          ]}
          search={false}
          pagination={false}
          toolBarRender={false}
        />,
      );
      expect(
        Array.from(container.querySelectorAll('tbody tr[data-row-key]')).map(
          (row) => row.id,
        ),
      ).toEqual(['', '1', '']);
      expect(
        container.querySelectorAll('.ant-pro-table-drag-icon'),
      ).toHaveLength(1);
    },
  );

  it.each([
    {
      name: 'without dragSortKey',
      dragSortKey: undefined,
      components: undefined,
    },
    {
      name: 'when components.body.row replaces the sortable row',
      dragSortKey: 'sort',
      components: {
        body: {
          row: (rowProps: React.ComponentPropsWithoutRef<'tr'>) => (
            <tr {...rowProps} />
          ),
        },
      },
    },
    {
      name: 'when components.body.row is explicitly undefined',
      dragSortKey: 'sort',
      components: { body: { row: undefined } },
    },
  ])('keeps the record off the <tr> $name', ({ dragSortKey, components }) => {
    const onRow = vi.fn(
      (record: { name: string }): HTMLAttributes<HTMLElement> => ({
        title: record.name,
      }),
    );
    const { container } = render(
      <DragSortTable
        dragSortKey={dragSortKey}
        components={components}
        onRow={onRow}
        rowKey="name"
        columns={[
          { dataIndex: 'sort', title: 'Sort' },
          { dataIndex: 'name', title: 'Name' },
        ]}
        dataSource={[{ name: 'kiner' }]}
        search={false}
        pagination={false}
        toolBarRender={false}
      />,
    );
    expect(onRow).toHaveBeenCalledWith({ name: 'kiner' }, 0);
    expect(container.querySelector('tbody tr[title="kiner"]')).toBeTruthy();
    expect(
      container.querySelector('tbody [data-pro-drag-sort-record]'),
    ).toBeNull();
  });

  it('🔥 [dragSort] render drag sort default handle by dragSortKey', async () => {
    const onDragSortEnd = vi.fn();
    type DataSourceItemStruct = {
      id: string;
      name: string;
    };
    const dataSource: DataSourceItemStruct[] = [
      {
        id: '1',
        name: 'kiner',
      },
      {
        id: '2',
        name: 'WenHui Tang',
      },
    ];
    const { container } = render(
      <DragSortTable
        search={false}
        toolBarRender={false}
        size="small"
        dataSource={dataSource}
        columns={[
          {
            title: '排序',
            dataIndex: 'sort',
          },
          {
            title: 'Id',
            dataIndex: 'id',
          },
          {
            title: '姓名',
            dataIndex: 'name',
          },
        ]}
        onDragSortEnd={onDragSortEnd}
        rowKey="id"
        dragSortKey="sort"
      />,
    );

    // 把第二行拖到第一行上方
    await dragRowUp(container, 1);

    // 默认拖动手柄应在第一列（dragSortKey="sort"）渲染
    // 验证 sortable 容器存在
    expect(
      container.querySelectorAll('[aria-roledescription="sortable"]').length,
    ).toBeGreaterThan(0);
    // 默认手柄应渲染 ant-pro-table-drag-icon
    expect(
      container.querySelectorAll('.ant-pro-table-drag-icon').length,
    ).toBeGreaterThan(0);
    // 拖动手柄应位于第一列（dragSortKey="sort" 列）的 td 内
    const firstRowFirstCell = container.querySelector('tbody tr td');
    expect(
      firstRowFirstCell?.querySelector('.ant-pro-table-drag-icon'),
    ).toBeTruthy();
    // 回调收到重排后的数据
    expect(onDragSortEnd).toHaveBeenCalledWith(1, 0, [
      { id: '2', name: 'WenHui Tang' },
      { id: '1', name: 'kiner' },
    ]);
  });

  it('🔥 [dragSort] render drag sort custom handle by dragSortHandlerRender', async () => {
    type DataSourceItemStruct = {
      id: number;
      name: string;
    };
    const dataSource: DataSourceItemStruct[] = [
      {
        id: 1,
        name: 'kiner',
      },
    ];
    const callback = vi.fn();
    const dragHandleRender = (
      rowData: Record<string, unknown>,
      idx: number,
    ) => {
      callback(rowData.name, idx);
      return (
        <>
          <MenuOutlined
            className="dragSortCustomHandle"
            style={{ cursor: 'grab', color: 'gold' }}
          />
          {idx + 1} - {rowData.name}
        </>
      );
    };
    const { container } = render(
      <DragSortTable
        size="small"
        dataSource={dataSource}
        columns={[
          {
            title: 'Id',
            dataIndex: 'id',
          },
          {
            title: '姓名',
            dataIndex: 'name',
          },
        ]}
        rowKey="id"
        dragSortKey="id"
        dragSortHandlerRender={dragHandleRender}
      />,
    );

    // 自定义拖动手柄通过 dragSortHandlerRender 渲染
    const customHandle = container.querySelector('.dragSortCustomHandle');
    expect(customHandle).toBeTruthy();
    // dragSortHandlerRender 返回的内容应包含序号和姓名
    expect(container.textContent).toContain('1 - kiner');
    expect(callback).toHaveBeenCalled();
    expect(callback).toHaveBeenCalledWith('kiner', 0);
  });

  it('🔥 [dragSort] custom render function', async () => {
    type DataSourceItemStruct = {
      id: number;
      name: string;
    };
    const dataSource: DataSourceItemStruct[] = [
      {
        id: 1,
        name: 'kiner',
      },
      {
        id: 2,
        name: 'WenHui Tang',
      },
      {
        id: 3,
        name: 'Kiner Tang',
      },
    ];
    const dragHandleRender = (
      rowData: Record<string, unknown>,
      idx: number,
    ) => (
      <>
        <MenuOutlined
          className="dragSortCustomHandle"
          style={{ cursor: 'grab', color: 'gold' }}
        />
        {idx + 1} - {rowData.name}
      </>
    );
    const callback = vi.fn();
    const { container } = render(
      <DragSortTable
        size="small"
        dataSource={dataSource}
        columns={[
          {
            title: '排序',
            dataIndex: 'sort',
            render: (dom, rowData, index) => {
              callback(rowData.name, index);
              return (
                <span className="customRender">{`自定义排序[${rowData.name}-${index}]`}</span>
              );
            },
          },
          {
            title: 'Id',
            dataIndex: 'id',
          },
          {
            title: '姓名',
            dataIndex: 'name',
          },
        ]}
        rowKey="id"
        dragSortKey="sort"
        dragSortHandlerRender={dragHandleRender}
      />,
    );

    // 自定义拖动手柄正常渲染
    expect(container.querySelector('.dragSortCustomHandle')).toBeTruthy();
    // 列的 render 函数返回 customRender，应正确渲染
    const customRenderEls = container.querySelectorAll('.customRender');
    expect(customRenderEls.length).toBe(3);
    // 验证第一行的自定义渲染内容
    expect(customRenderEls[0]?.textContent).toBe('自定义排序[kiner-0]');
    expect(customRenderEls[1]?.textContent).toBe('自定义排序[WenHui Tang-1]');
    expect(customRenderEls[2]?.textContent).toBe('自定义排序[Kiner Tang-2]');
    expect(callback).toHaveBeenCalled();
    expect(callback).toHaveBeenCalledWith('kiner', 0);
  });
});
