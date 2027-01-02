import type {
  ActionType,
  ProColumns,
  ProFormInstance,
} from '@ant-design/pro-components';
import {
  EditableProTable,
  ProDescriptions,
  ProForm,
} from '@ant-design/pro-components';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from '@testing-library/react';
import React, { startTransition, Suspense, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEditableArray } from '../../src/utils/useEditableArray';
import { useEditableMap } from '../../src/utils/useEditableMap';

type RecordKey = React.Key | React.Key[];

/** name 模式下表格以数组位置为 key，业务 key 用字符串 */
type Row = { id: number | string; title: string; children?: Row[] };

const columns: ProColumns<Row>[] = [
  { title: '标题', dataIndex: 'title' },
  {
    title: '操作',
    valueType: 'option',
    render: () => null,
  },
];

/** 由测试决定每一次请求何时返回 */
function createServer() {
  const pending = new Map<string, () => void>();
  return {
    pending,
    request: (key: React.Key | React.Key[]) =>
      new Promise<void>((resolve) => {
        pending.set(String(key), resolve);
      }),
    respond: async (...keys: string[]) => {
      await act(async () => {
        keys.forEach((key) => pending.get(key)?.());
      });
    },
  };
}

afterEach(() => {
  cleanup();
});

describe('EditableProTable with overlapping requests', () => {
  const Editing = (props: {
    onSave: (key: RecordKey) => Promise<unknown>;
    onDelete?: (key: RecordKey) => Promise<unknown>;
    onRows: (rows: readonly Row[]) => void;
    initialKeys?: React.Key[];
  }) => {
    const [value, setValue] = useState<readonly Row[]>([
      { id: 1, title: 'one' },
      { id: 2, title: 'two' },
      { id: 3, title: 'three' },
    ]);
    const [keys, setKeys] = useState<React.Key[]>(props.initialKeys ?? [1, 2]);
    return (
      <EditableProTable<Row>
        rowKey="id"
        columns={columns}
        value={value}
        onChange={(rows) => {
          props.onRows(rows);
          setValue(rows);
        }}
        recordCreatorProps={false}
        editable={{
          type: 'multiple',
          editableKeys: keys,
          onChange: setKeys,
          onSave: props.onSave,
          onDelete: props.onDelete,
        }}
      />
    );
  };
  const type = (container: HTMLElement, index: number, value: string) =>
    fireEvent.change(
      container.querySelectorAll('.ant-table-tbody input')[index],
      { target: { value } },
    );
  const inputValues = (container: HTMLElement) =>
    Array.from(
      container.querySelectorAll<HTMLInputElement>('.ant-table-tbody input'),
      (input) => input.value,
    );
  /** 按输入框当前值找到所在行的操作按钮 */
  const actionOf = (container: HTMLElement, value: string, text: string) => {
    const input = Array.from(
      container.querySelectorAll<HTMLInputElement>('.ant-table-tbody input'),
    ).find((element) => element.value === value);
    return within(input!.closest('tr')!).getByText(text);
  };

  it.each([
    ['one after the other', [['1'], ['2']]],
    ['in reverse order', [['2'], ['1']]],
    ['at the same time', [['1', '2']]],
  ])('keeps both rows when the saves finish %s', async (_, responses) => {
    const server = createServer();
    const onRows = vi.fn();
    const { container, getAllByText } = render(
      <Editing onSave={server.request} onRows={onRows} />,
    );
    type(container, 0, 'ONE');
    type(container, 1, 'TWO');
    for (const [index, button] of getAllByText('保存').entries()) {
      fireEvent.click(button);
      await waitFor(() => expect(server.pending.size).toBe(index + 1));
    }
    for (const keys of responses) await server.respond(...keys);

    expect(onRows.mock.lastCall?.[0]).toMatchObject([
      { id: 1, title: 'ONE' },
      { id: 2, title: 'TWO' },
      { id: 3, title: 'three' },
    ]);
    expect(container.querySelectorAll('.ant-table-tbody input')).toHaveLength(
      0,
    );
  });

  it.each([
    ['save', ['1', 'delete 3']],
    ['delete', ['delete 3', '1']],
  ])('keeps both changes when the %s finishes first', async (_, responses) => {
    const server = createServer();
    const onRows = vi.fn();
    const { container, getAllByText, findByText } = render(
      <Editing
        initialKeys={[1, 3]}
        onSave={server.request}
        onDelete={(key) => server.request(`delete ${key}`)}
        onRows={onRows}
      />,
    );
    type(container, 0, 'ONE');
    fireEvent.click(getAllByText('保存')[0]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[1]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    for (const key of responses) await server.respond(key);

    await waitFor(() => {
      expect(onRows.mock.lastCall?.[0]).toHaveLength(2);
      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { id: 1, title: 'ONE' },
        { id: 2, title: 'two' },
      ]);
    });
  });

  const FormTable = ({
    server,
    formRef,
    rows = [
      { id: 'a', title: 'one' },
      { id: 'b', title: 'two' },
      { id: 'c', title: 'three' },
    ],
    keys: initialKeys,
    rowKey = 'id',
    onCancel,
    onDelete,
    actionRef,
  }: {
    server: ReturnType<typeof createServer>;
    formRef: React.MutableRefObject<ProFormInstance | undefined>;
    rows?: Row[];
    keys?: React.Key[];
    rowKey?: string | ((row: Row, index?: number) => React.Key);
    onCancel?: (
      key: RecordKey,
      row: Row & { index?: number },
      originRow: Row & { index?: number },
    ) => Promise<unknown>;
    onDelete?: (
      key: RecordKey,
      row: Row & { index?: number },
    ) => Promise<unknown>;
    actionRef?: React.Ref<ActionType | undefined>;
  }) => {
    const [keys, setKeys] = useState<React.Key[]>(
      initialKeys ?? rows.map((row) => row.id),
    );
    return (
      <ProForm
        formRef={formRef}
        submitter={false}
        initialValues={{ table: rows }}
      >
        <EditableProTable<Row>
          actionRef={actionRef}
          rowKey={rowKey}
          name="table"
          columns={columns}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: setKeys,
            onSave: (_key, row) => server.request(`save ${row.id}`),
            onDelete:
              onDelete ?? ((_key, row) => server.request(`delete ${row.id}`)),
            onCancel,
          }}
        />
      </ProForm>
    );
  };

  it('keeps both rows of a table bound to a form', async () => {
    const server = createServer();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const { container, getAllByText } = render(
      <FormTable server={server} formRef={formRef} />,
    );
    type(container, 0, 'ONE');
    type(container, 1, 'TWO');
    const saves = getAllByText('保存');
    for (const index of [0, 1]) {
      fireEvent.click(saves[index]);
      await waitFor(() => expect(server.pending.size).toBe(index + 1));
    }
    await server.respond('save a');
    await server.respond('save b');

    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'a', title: 'ONE' },
        { id: 'b', title: 'TWO' },
        { id: 'c', title: 'three' },
      ]),
    );
  });

  it.each([
    ['save', ['save b', 'delete a']],
    ['delete', ['delete a', 'save b']],
  ])(
    'writes to the right row of a form when the %s finishes first',
    async (_, responses) => {
      const server = createServer();
      const formRef = { current: undefined as ProFormInstance | undefined };
      const { container, getAllByText, findByText } = render(
        <FormTable server={server} formRef={formRef} />,
      );
      type(container, 1, 'TWO');
      fireEvent.click(getAllByText('保存')[1]);
      await waitFor(() => expect(server.pending.size).toBe(1));
      fireEvent.click(getAllByText('删除')[0]);
      fireEvent.click(await findByText('确 定'));
      await waitFor(() => expect(server.pending.size).toBe(2));
      for (const key of responses) await server.respond(key);

      await waitFor(() => {
        const rows = formRef.current?.getFieldValue('table');
        expect(rows).toHaveLength(2);
        expect(rows).toMatchObject([
          { id: 'b', title: 'TWO' },
          { id: 'c', title: 'three' },
        ]);
      });
      // 只剩 c 仍在编辑
      const inputs = container.querySelectorAll<HTMLInputElement>(
        '.ant-table-tbody input',
      );
      expect(Array.from(inputs, (input) => input.value)).toEqual(['three']);
    },
  );

  /** 最后一行的业务键 '1' 与第二行的位置键同名 */
  const fourRows: Row[] = [
    { id: 'a', title: 'one' },
    { id: 'b', title: 'two' },
    { id: 'c', title: 'three' },
    { id: '1', title: 'four' },
  ];
  /** startEditable 按传入的 key 记录编辑前的行，共享快照指向最后一次调用的行 */
  const startEditable = (
    actionRef: React.RefObject<ActionType | null>,
    key: React.Key,
    row: Row,
  ) => {
    act(() => {
      actionRef.current?.startEditable(key, row);
    });
  };

  it('does not cancel another row when a delete moves a row onto its key', async () => {
    const server = createServer();
    const onCancel = vi.fn(async () => {});
    const { container, getAllByText, findByText } = render(
      <FormTable
        server={server}
        formRef={{ current: undefined }}
        onCancel={onCancel}
        rows={fourRows}
      />,
    );
    type(container, 3, 'FOUR');
    // Delete c at position 2, then a at position 0. a finishes first, so c
    // moves to position 1, which is the business key of the last row.
    fireEvent.click(getAllByText('删除')[2]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    await waitFor(() => expect(getAllByText('确 定')).toHaveLength(2));
    fireEvent.click(getAllByText('确 定')[1]);
    await waitFor(() => expect(server.pending.size).toBe(2));
    await server.respond('delete a');
    await server.respond('delete c');

    expect(onCancel).not.toHaveBeenCalled();
    const inputs = container.querySelectorAll<HTMLInputElement>(
      '.ant-table-tbody input',
    );
    expect(Array.from(inputs, (input) => input.value)).toEqual(['two', 'FOUR']);
  });

  it('keeps the snapshot of the row a delete moves onto', async () => {
    const server = createServer();
    const actionRef = React.createRef<ActionType>();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const { container, getAllByText, findByText } = render(
      <FormTable
        server={server}
        formRef={formRef}
        actionRef={actionRef}
        rows={fourRows}
      />,
    );
    startEditable(actionRef, '1', fourRows[3]);
    type(container, 3, 'FOUR');
    fireEvent.click(getAllByText('删除')[2]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    await waitFor(() => expect(getAllByText('确 定')).toHaveLength(2));
    fireEvent.click(getAllByText('确 定')[1]);
    await waitFor(() => expect(server.pending.size).toBe(2));
    await server.respond('delete a');
    await server.respond('delete c');
    // b was the last row to enter editing, so the shared snapshot is b's.
    startEditable(actionRef, 'b', fourRows[1]);

    // Cancelling '1', now the second row, must restore its own pre-edit data
    // rather than falling back to the shared snapshot.
    await act(async () => {
      fireEvent.click(getAllByText('取消')[1]);
    });
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'b', title: 'two' },
        { id: '1', title: 'four' },
      ]),
    );
  });

  it('keeps the snapshot of the row a save moves onto', async () => {
    const server = createServer();
    const actionRef = React.createRef<ActionType>();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const { container, getAllByText, findByText } = render(
      <FormTable
        server={server}
        formRef={formRef}
        actionRef={actionRef}
        rows={fourRows}
      />,
    );
    startEditable(actionRef, '1', fourRows[3]);
    startEditable(actionRef, 'c', fourRows[2]);
    // Adding a row files both snapshots under their positions as well, so '1'
    // cannot be told apart from c's old position '2' by its key alone.
    await act(async () => {
      actionRef.current?.addEditRecord({ id: 'x', title: 'x' });
    });
    await waitFor(() => expect(inputValues(container)).toHaveLength(5));
    type(container, 2, 'THREE');
    type(container, 3, 'FOUR');
    fireEvent.click(getAllByText('保存')[2]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    await server.respond('delete a');
    await server.respond('save c');

    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'b', title: 'two' },
        { id: 'c', title: 'THREE' },
        { id: '1', title: 'FOUR' },
        { id: 'x', title: 'x' },
      ]),
    );
    // Cancelling '1' must restore its own pre-edit data, not another row's.
    fireEvent.click(actionOf(container, 'FOUR', '取消'));
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'b', title: 'two' },
        { id: 'c', title: 'THREE' },
        { id: '1', title: 'four' },
        { id: 'x', title: 'x' },
      ]),
    );
  });

  it('does not leave the saved row snapshot under its new position', async () => {
    const server = createServer();
    const actionRef = React.createRef<ActionType>();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const rows: Row[] = [
      { id: 'a', title: 'one' },
      { id: 'b', title: 'two' },
      { id: 'c', title: 'three' },
      { id: 'd', title: 'four' },
    ];
    const { container, getAllByText, findByText } = render(
      <FormTable
        server={server}
        formRef={formRef}
        actionRef={actionRef}
        rows={rows}
      />,
    );
    startEditable(actionRef, 'c', rows[2]);
    type(container, 2, 'THREE');
    fireEvent.click(getAllByText('保存')[2]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    // a finishes first, so c moves from position 2 to 1 and gets its snapshot
    // filed under '1' before its save returns.
    await server.respond('delete a');
    await server.respond('save c');

    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'b', title: 'two' },
        { id: 'c', title: 'THREE' },
        { id: 'd', title: 'four' },
      ]),
    );
    // Edit the saved row again and cancel: the saved value must stay.
    startEditable(actionRef, 'c', { id: 'c', title: 'THREE' });
    await waitFor(() => expect(inputValues(container)).toHaveLength(3));
    await act(async () => {
      fireEvent.click(actionOf(container, 'THREE', '取消'));
    });
    await waitFor(() => expect(inputValues(container)).toHaveLength(2));
    expect(formRef.current?.getFieldValue('table')).toMatchObject([
      { id: 'b', title: 'two' },
      { id: 'c', title: 'THREE' },
      { id: 'd', title: 'four' },
    ]);
  });

  it('releases the new-row marker under its position once the row is saved', async () => {
    const server = createServer();
    const onDelete = vi.fn(async () => {});
    const actionRef = React.createRef<ActionType>();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const { container, getAllByText } = render(
      <FormTable
        server={server}
        formRef={formRef}
        actionRef={actionRef}
        onDelete={onDelete}
        rows={[
          { id: 'a', title: 'one' },
          { id: 'b', title: 'two' },
        ]}
      />,
    );
    // In name mode a new row goes straight into the data, with a null snapshot
    // under its key and under its position.
    await act(async () => {
      actionRef.current?.addEditRecord({ id: 'new', title: 'new' });
    });
    await waitFor(() => expect(inputValues(container)).toHaveLength(3));
    type(container, 2, 'NEW');
    fireEvent.click(getAllByText('保存')[2]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    await server.respond('save new');
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'a', title: 'one' },
        { id: 'b', title: 'two' },
        { id: 'new', title: 'NEW' },
      ]),
    );
    await waitFor(() => expect(inputValues(container)).toHaveLength(2));

    // Editing the saved row again and cancelling must not treat it as new.
    startEditable(actionRef, 'new', { id: 'new', title: 'NEW' });
    await waitFor(() => expect(inputValues(container)).toHaveLength(3));
    fireEvent.click(actionOf(container, 'NEW', '取消'));
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'a', title: 'one' },
        { id: 'b', title: 'two' },
        { id: 'new', title: 'NEW' },
      ]),
    );
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('releases the new-row marker that moved with the row', async () => {
    const server = createServer();
    const onDelete = vi.fn(async () => {});
    const actionRef = React.createRef<ActionType>();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const { container, getAllByText, findByText } = render(
      <FormTable
        server={server}
        formRef={formRef}
        actionRef={actionRef}
        onDelete={onDelete}
        rows={[
          { id: 'a', title: 'one' },
          { id: 'b', title: 'two' },
        ]}
      />,
    );
    // In name mode a new row goes straight into the data at position 2.
    await act(async () => {
      actionRef.current?.addEditRecord({ id: 'new', title: 'new' });
    });
    await waitFor(() => expect(inputValues(container)).toHaveLength(3));
    type(container, 2, 'NEW');
    fireEvent.click(getAllByText('保存')[2]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    // onDelete resolves at once, so the delete of a finishes first and the new
    // row moves to position 1 before its save returns.
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(inputValues(container)).toEqual(['two', 'NEW']));
    onDelete.mockClear();
    await server.respond('save new');
    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'b', title: 'two' },
        { id: 'new', title: 'NEW' },
      ]),
    );
    await waitFor(() => expect(inputValues(container)).toHaveLength(1));

    // The saved row is no longer new: editing it again and cancelling must
    // keep it.
    startEditable(actionRef, 'new', { id: 'new', title: 'NEW' });
    await waitFor(() => expect(inputValues(container)).toHaveLength(2));
    await act(async () => {
      fireEvent.click(actionOf(container, 'NEW', '取消'));
    });
    await waitFor(() => expect(inputValues(container)).toHaveLength(1));
    expect(formRef.current?.getFieldValue('table')).toMatchObject([
      { id: 'b', title: 'two' },
      { id: 'new', title: 'NEW' },
    ]);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it.each([
    ['a missing key field', 'id'],
    ['an index rowKey', (_row: Row, index?: number) => index!],
    ['a string index rowKey', (_row: Row, index?: number) => String(index!)],
  ])(
    'releases only the deleted row snapshot when rows have %s',
    async (_, rowKey) => {
      const server = createServer();
      const onCancel = vi.fn(
        async (_key: RecordKey, _row: Row, _origin: Row) => {},
      );
      const actionRef = React.createRef<ActionType>();
      const formRef = { current: undefined as ProFormInstance | undefined };
      const rows = [
        { title: 'one' },
        { title: 'two' },
        { title: 'three' },
      ] as Row[];
      const { container, getAllByText, findByText } = render(
        <FormTable
          server={server}
          formRef={formRef}
          actionRef={actionRef}
          rows={rows}
          keys={['0', '1', '2']}
          rowKey={rowKey}
          onCancel={onCancel}
          onDelete={(key) => server.request(`delete ${key}`)}
        />,
      );
      startEditable(actionRef, '0', rows[0]);
      startEditable(actionRef, '1', rows[1]);
      fireEvent.click(getAllByText('删除')[2]);
      fireEvent.click(await findByText('确 定'));
      await waitFor(() => expect(server.pending.size).toBe(1));
      await server.respond('delete 2');
      await waitFor(() => expect(inputValues(container)).toHaveLength(2));
      // Row 1 was the last to enter editing, so the shared snapshot is its.
      startEditable(actionRef, '1', rows[1]);

      // Cancelling row 0 must hand onCancel its own pre-edit row. Deleting the
      // editing row 2 called onCancel too, so only look at the cancel.
      onCancel.mockClear();
      fireEvent.click(actionOf(container, 'one', '取消'));
      await waitFor(() => expect(onCancel).toHaveBeenCalled());
      const originRows = onCancel.mock.calls.map((call) => call[2]);
      expect(originRows.every((origin) => origin.title === 'one')).toBe(true);
    },
  );

  it('keeps both fields of ProDescriptions', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<Record<string, string>>({
        first: 'a',
        second: 'b',
      });
      const [keys, setKeys] = useState<React.Key[]>(['first', 'second']);
      return (
        <ProDescriptions
          dataSource={value}
          onDataSourceChange={(next) => {
            onRows(next);
            setValue(next ?? {});
          }}
          columns={[
            { title: 'first', dataIndex: 'first' },
            { title: 'second', dataIndex: 'second' },
          ]}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: setKeys,
            onSave: server.request,
          }}
        />
      );
    };
    const { container } = render(<Demo />);
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'A' } });
    fireEvent.change(inputs[1], { target: { value: 'B' } });
    const saves = container.querySelectorAll('.anticon-check');
    expect(saves).toHaveLength(2);
    for (const [index, button] of Array.from(saves).entries()) {
      fireEvent.click(button);
      await waitFor(() => expect(server.pending.size).toBe(index + 1));
    }
    await server.respond('first');
    await server.respond('second');

    expect(onRows).toHaveBeenLastCalledWith({ first: 'A', second: 'B' });
  });

  it('leaves both ProDescriptions fields when the saves finish together', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<Record<string, string>>({
        first: 'a',
        second: 'b',
      });
      const [keys, setKeys] = useState<React.Key[]>(['first', 'second']);
      return (
        <ProDescriptions
          dataSource={value}
          onDataSourceChange={(next) => {
            onRows(next);
            setValue(next ?? {});
          }}
          columns={[
            { title: 'first', dataIndex: 'first' },
            { title: 'second', dataIndex: 'second' },
          ]}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: setKeys,
            onSave: server.request,
          }}
        />
      );
    };
    const { container } = render(<Demo />);
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'A' } });
    fireEvent.change(inputs[1], { target: { value: 'B' } });
    const saves = container.querySelectorAll('.anticon-check');
    for (const [index, button] of Array.from(saves).entries()) {
      fireEvent.click(button);
      await waitFor(() => expect(server.pending.size).toBe(index + 1));
    }
    await server.respond('first', 'second');

    expect(onRows.mock.lastCall?.[0]).toEqual({ first: 'A', second: 'B' });
    expect(container.querySelectorAll('input')).toHaveLength(0);
  });

  it('keeps the other ProDescriptions field editing after one controlled save', async () => {
    const server = createServer();
    const onKeys = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<Record<string, string>>({
        first: 'a',
        second: 'b',
      });
      const [keys, setKeys] = useState<React.Key[]>(['first', 'second']);
      return (
        <ProDescriptions
          dataSource={value}
          onDataSourceChange={(next) => setValue(next ?? {})}
          columns={[
            { title: 'first', dataIndex: 'first' },
            { title: 'second', dataIndex: 'second' },
          ]}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: (next) => {
              onKeys(next);
              setKeys(next);
            },
            onSave: server.request,
          }}
        />
      );
    };
    const { container } = render(<Demo />);
    const inputs = container.querySelectorAll('input');
    fireEvent.change(inputs[1], { target: { value: 'B' } });
    fireEvent.click(container.querySelectorAll('.anticon-check')[0]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    await server.respond('first');

    // Only the first field left editing; the second keeps its unsaved input.
    await waitFor(() => expect(onKeys.mock.lastCall?.[0]).toEqual(['second']));
    const remaining = container.querySelectorAll<HTMLInputElement>('input');
    expect(Array.from(remaining, (input) => input.value)).toEqual(['B']);
  });

  it('forgets a rejected ProDescriptions edit key before the next start', async () => {
    let utils!: ReturnType<typeof useEditableMap>;
    // The parent never changes the keys, so every change is rejected.
    const keys: React.Key[] = ['first'];
    const Demo = () => {
      utils = useEditableMap({
        dataSource: {},
        setDataSource: () => {},
        type: 'single',
        editableKeys: keys,
        onChange: () => {},
      });
      return null;
    };
    render(<Demo />);
    await act(async () => {
      utils.cancelEditable('first');
    });
    let started: boolean | undefined;
    await act(async () => {
      started = utils.startEditable('second');
    });

    // first is still editing for the parent, so single mode must refuse.
    expect(started).toBe(false);
  });

  it('keeps children produced by the edit when the row had none', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<Row[]>([{ id: 'p', title: 'P' }]);
      return (
        <EditableProTable<Row>
          rowKey="id"
          columns={columns}
          value={value}
          onChange={(rows) => {
            onRows(rows);
            setValue(rows as Row[]);
          }}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: ['p'],
            onSave: async (_key, row) => {
              // The edit itself produced a child, e.g. through a transform.
              row.children = [{ id: 'c', title: 'C' }];
              await server.request('save p');
            },
          }}
        />
      );
    };
    const { container, getAllByText } = render(<Demo />);
    type(container, 0, 'P-EDIT');
    fireEvent.click(getAllByText('保存')[0]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    await server.respond('save p');

    await waitFor(() =>
      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { id: 'p', title: 'P-EDIT', children: [{ id: 'c', title: 'C' }] },
      ]),
    );
  });

  it('does not bring back the last child deleted while its parent is saved', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<Row[]>([
        { id: 'p', title: 'P', children: [{ id: 'c1', title: 'C' }] },
      ]);
      return (
        <EditableProTable<Row>
          rowKey="id"
          columns={columns}
          expandable={{ defaultExpandAllRows: true }}
          value={value}
          onChange={(rows) => {
            onRows(rows);
            setValue(rows as Row[]);
          }}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: ['p', 'c1'],
            onSave: (key) => server.request(`save ${key}`),
            onDelete: (key) => server.request(`delete ${key}`),
          }}
        />
      );
    };
    const { container, getAllByText, findByText } = render(<Demo />);
    type(container, 0, 'P-EDIT');
    fireEvent.click(getAllByText('保存')[0]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[1]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    // The child is deleted before the parent's save returns.
    await server.respond('delete c1');
    await server.respond('save p');

    await waitFor(() =>
      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { id: 'p', title: 'P-EDIT' },
      ]),
    );
    const rows = onRows.mock.lastCall?.[0] as Row[];
    expect(rows[0].children ?? []).toEqual([]);
  });

  it('adds two rows in one batch on top of each other', async () => {
    const setDataSource = vi.fn();
    let utils!: ReturnType<typeof useEditableArray<Row>>;
    const Demo = () => {
      utils = useEditableArray<Row>({
        getRowKey: (row) => row.id,
        dataSource: [],
        setDataSource,
        tableName: 'table',
        type: 'multiple',
      });
      return null;
    };
    render(<Demo />);
    await act(async () => {
      utils.addEditRecord({ id: 'a', title: 'A' });
      utils.addEditRecord({ id: 'b', title: 'B' });
    });

    // The second add must see the row written by the first one, and both
    // rows end up editing.
    expect(setDataSource).toHaveBeenLastCalledWith([
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
    ]);
    expect(utils.editableKeys).toEqual(['a', 'b']);
  });

  it('rejects a second row added in the same batch in single mode', async () => {
    const setDataSource = vi.fn();
    let utils!: ReturnType<typeof useEditableArray<Row>>;
    const Demo = () => {
      utils = useEditableArray<Row>({
        getRowKey: (row) => row.id,
        dataSource: [],
        setDataSource,
        tableName: 'table',
        type: 'single',
      });
      return null;
    };
    render(<Demo />);
    let second: boolean | undefined;
    await act(async () => {
      utils.addEditRecord({ id: 'a', title: 'A' });
      second = utils.addEditRecord({ id: 'b', title: 'B' });
    });

    expect(second).toBe(false);
    expect(utils.editableKeys).toEqual(['a']);
  });

  it('does not bring back a cleared row when another starts in the same batch', async () => {
    let utils!: ReturnType<typeof useEditableArray<Row>>;
    const Demo = () => {
      utils = useEditableArray<Row>({
        getRowKey: (row) => row.id,
        dataSource: [],
        setDataSource: () => {},
        type: 'single',
      });
      return null;
    };
    render(<Demo />);
    await act(async () => utils.setEditableRowKeys(['a']));
    let started: boolean | undefined;
    await act(async () => {
      utils.setEditableRowKeys([]);
      started = utils.startEditable('b');
    });

    expect(started).toBe(true);
    expect(utils.editableKeys).toEqual(['b']);
  });

  it('cancels a row started in the same batch in name mode', async () => {
    let utils!: ReturnType<typeof useEditableArray<Row>>;
    const Demo = () => {
      utils = useEditableArray<Row>({
        getRowKey: (row) => row.id,
        dataSource: [{ id: 'b', title: 'b' }],
        setDataSource: () => {},
        tableName: 'table',
        type: 'multiple',
      });
      return null;
    };
    render(<Demo />);
    await act(async () => {
      utils.startEditable('b');
      await utils.cancelEditable('b');
    });

    expect(utils.editableKeys).toEqual([]);
  });

  it('ignores a repeated cancel instead of cancelling another row', async () => {
    const onCancel = vi.fn(async (_key: RecordKey) => {});
    let utils!: ReturnType<typeof useEditableArray<Row>>;
    const Demo = () => {
      utils = useEditableArray<Row>({
        getRowKey: (row) => row.id,
        dataSource: [
          { id: '1', title: 'one' },
          { id: 'a', title: 'a' },
        ],
        setDataSource: () => {},
        tableName: 'table',
        type: 'multiple',
        onCancel,
      });
      return null;
    };
    render(<Demo />);
    await act(async () => utils.setEditableRowKeys(['1', 'a']));
    onCancel.mockClear();
    await act(async () => {
      await utils.cancelEditable('a');
      await utils.cancelEditable('a');
    });

    expect(onCancel.mock.calls.map((call) => call[0])).toEqual(['a', 'a']);
    expect(utils.editableKeys).toEqual(['1']);
  });

  /** 没有业务 key 的表（按位置寻址），等待期间删行会让位置错位 */
  const KeylessTable = ({
    server,
    onRows,
  }: {
    server: ReturnType<typeof createServer>;
    onRows: (rows: readonly Row[]) => void;
  }) => {
    const [value, setValue] = useState<readonly Row[]>(
      // The rows carry no id, so every row is addressed by its position.
      [{ title: 'a' }, { title: 'b' }, { title: 'c' }] as Row[],
    );
    const [keys, setKeys] = useState<React.Key[]>(['0', '1']);
    return (
      <EditableProTable<Row>
        rowKey="id"
        columns={columns}
        value={value}
        onChange={(rows) => {
          onRows(rows);
          setValue(rows);
        }}
        recordCreatorProps={false}
        editable={{
          type: 'multiple',
          editableKeys: keys,
          onChange: setKeys,
          onSave: (key) => server.request(`save ${key}`),
          onDelete: (key) => server.request(`delete ${key}`),
        }}
      />
    );
  };

  it.each([
    ['save', 'save 1', ['delete 0', 'save 1']],
    ['delete', 'delete 1', ['delete 0', 'delete 1']],
  ])(
    'does not apply a keyless row %s to the row that takes its position',
    async (_, first, responses) => {
      const server = createServer();
      const onRows = vi.fn();
      const { container, getAllByText, findByText } = render(
        <KeylessTable server={server} onRows={onRows} />,
      );
      type(container, 1, 'B');
      if (first === 'save 1') {
        fireEvent.click(getAllByText('保存')[1]);
      } else {
        fireEvent.click(getAllByText('删除')[1]);
        fireEvent.click(await findByText('确 定'));
      }
      await waitFor(() => expect(server.pending.size).toBe(1));
      fireEvent.click(getAllByText('删除')[0]);
      // A popconfirm opened earlier stays in the document, so take the last.
      const confirms = getAllByText('确 定');
      await waitFor(() =>
        expect(confirms.length).toBe(first === 'save 1' ? 1 : 2),
      );
      fireEvent.click(confirms[confirms.length - 1]);
      await waitFor(() => expect(server.pending.size).toBe(2));
      // Row a goes first, so b moves from position 1 to 0 and c takes 1.
      for (const key of responses) await server.respond(key);

      // The request for b can no longer be placed on a row: c must stay c.
      await waitFor(() =>
        expect(onRows.mock.lastCall?.[0]).toMatchObject([
          { title: 'b' },
          { title: 'c' },
        ]),
      );
    },
  );

  it('does not treat the first row as a saved row with an index rowKey', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<readonly Row[]>([
        { title: 'a' },
        { title: 'b' },
        { title: 'c' },
      ] as Row[]);
      return (
        <EditableProTable<Row>
          rowKey={(_row, index) => index!}
          columns={columns}
          value={value}
          onChange={(rows) => {
            onRows(rows);
            setValue(rows);
          }}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: [0],
            onSave: (key) => server.request(`save ${key}`),
            onDelete: (key) => server.request(`delete ${key}`),
          }}
        />
      );
    };
    const { container, getAllByText, findByText } = render(<Demo />);
    type(container, 0, 'A');
    fireEvent.click(getAllByText('保存')[0]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    // The same row is deleted and the delete finishes first.
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    await server.respond('delete 0');
    await server.respond('save 0');

    // The saved row is gone: its edit must not land on the row that took
    // its index.
    await waitFor(() =>
      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { title: 'b' },
        { title: 'c' },
      ]),
    );
  });

  it.each([
    ['its own row first', 0, ['delete 0', 'save 0'], ['0']],
    ['the row before it first', 1, ['delete 0', 'save 1'], ['0', '1']],
  ])(
    'does not move a request with a string index rowKey when %s is deleted',
    async (_, saved, responses, editing) => {
      const server = createServer();
      const onRows = vi.fn();
      const Demo = () => {
        const [value, setValue] = useState<readonly Row[]>([
          { title: 'a' },
          { title: 'b' },
          { title: 'c' },
        ] as Row[]);
        return (
          <EditableProTable<Row>
            rowKey={(_row, index) => String(index!)}
            columns={columns}
            value={value}
            onChange={(rows) => {
              onRows(rows);
              setValue(rows);
            }}
            recordCreatorProps={false}
            editable={{
              type: 'multiple',
              editableKeys: editing,
              onSave: (key) => server.request(`save ${key}`),
              onDelete: (key) => server.request(`delete ${key}`),
            }}
          />
        );
      };
      const { container, getAllByText, findByText } = render(<Demo />);
      type(container, saved === 0 ? 0 : 1, 'SAVED');
      fireEvent.click(getAllByText('保存')[saved === 0 ? 0 : 1]);
      await waitFor(() => expect(server.pending.size).toBe(1));
      fireEvent.click(getAllByText('删除')[0]);
      fireEvent.click(await findByText('确 定'));
      await waitFor(() => expect(server.pending.size).toBe(2));
      // Deleting a shifts every later row up by one position.
      for (const key of responses) await server.respond(key);

      await waitFor(() => expect(onRows).toHaveBeenCalled());
      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { title: 'b' },
        { title: 'c' },
      ]);
    },
  );

  it.each([
    ['an index rowKey', (_row: Row, index?: number) => index!, 0],
    [
      'a string index rowKey',
      (_row: Row, index?: number) => String(index!),
      '0',
    ],
    [
      'a prefixed index rowKey',
      (_row: Row, index?: number) => `row-${index!}`,
      'row-0',
    ],
  ] as const)(
    'does not apply a saved single row onto a replacement with %s',
    async (_, rowKey, editingKey) => {
      const server = createServer();
      const onRows = vi.fn();
      const Demo = () => {
        const [value, setValue] = useState<readonly Row[]>([
          { title: 'a' },
        ] as Row[]);
        return (
          <>
            <button
              type="button"
              onClick={() => setValue([{ title: 'replacement' }] as Row[])}
            >
              replace
            </button>
            <EditableProTable<Row>
              rowKey={rowKey}
              columns={columns}
              value={value}
              onChange={(rows) => {
                onRows(rows);
                setValue(rows);
              }}
              recordCreatorProps={false}
              editable={{
                type: 'multiple',
                editableKeys: [editingKey],
                onSave: (key) => server.request(`save ${key}`),
              }}
            />
          </>
        );
      };
      const { container, getAllByText, getByText } = render(<Demo />);
      type(container, 0, 'A');
      fireEvent.click(getAllByText('保存')[0]);
      await waitFor(() => expect(server.pending.size).toBe(1));
      // The parent replaces the only row while the save is in flight.
      await act(async () => {
        fireEvent.click(getByText('replace'));
      });
      await waitFor(() => expect(getByText('replace')).toBeTruthy());
      // The request key differs per rowKey, so answer whatever is pending.
      expect(server.pending.size).toBe(1);
      await server.respond(...[...server.pending.keys()]);
      // Let the finished save run through.
      await act(async () => {
        for (let i = 0; i < 10; i++) await Promise.resolve();
      });

      // The row the request was for is gone: nothing is written over the
      // replacement.
      expect(onRows).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['an index rowKey', (_row: Row, index?: number) => index!],
    ['a string index rowKey', (_row: Row, index?: number) => String(index!)],
  ])(
    'keeps the surviving row snapshot after %s rows shrink to one',
    async (_, rowKey) => {
      const server = createServer();
      const onCancel = vi.fn(
        async (_key: RecordKey, _row: Row, _origin: Row) => {},
      );
      const actionRef = React.createRef<ActionType>();
      const formRef = { current: undefined as ProFormInstance | undefined };
      const { getAllByText, findByText } = render(
        <FormTable
          server={server}
          formRef={formRef}
          actionRef={actionRef}
          rowKey={rowKey}
          keys={['0', '1']}
          onCancel={onCancel}
          onDelete={(key) => server.request(`delete ${key}`)}
          rows={[{ title: 'one' }, { title: 'two' }] as Row[]}
        />,
      );
      // Row 0 has a pre-edit snapshot that differs from what it shows now.
      await act(async () => {
        actionRef.current?.startEditable?.('0', { title: 'original' });
      });
      fireEvent.click(getAllByText('删除')[1]);
      fireEvent.click(await findByText('确 定'));
      await waitFor(() => expect(server.pending.size).toBe(1));
      await server.respond('delete 1');
      await waitFor(() => expect(getAllByText('删除')).toHaveLength(1));

      onCancel.mockClear();
      fireEvent.click(getAllByText('取消')[0]);
      await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(2));
      // The action reports the current row first; the pre-edit row comes
      // from the snapshot when the editing state is cleared.
      expect(onCancel.mock.lastCall?.[2]).toMatchObject({ title: 'original' });
    },
  );

  it('does not trust a business key that two rows share', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<readonly Row[]>([
        { id: 'x', title: 'a' },
        { id: 'x', title: 'b' },
        { id: 'y', title: 'c' },
      ]);
      const [keys, setKeys] = useState<React.Key[]>(['x']);
      return (
        <EditableProTable<Row>
          rowKey="id"
          columns={columns}
          value={value}
          onChange={(rows) => {
            onRows(rows);
            setValue(rows);
          }}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: setKeys,
            onSave: (_key, row) => server.request(`save ${row.title}`),
            onDelete: (_key, row) => server.request(`delete ${row.title}`),
          }}
        />
      );
    };
    const { container, getAllByText, findByText } = render(<Demo />);
    // Both rows share the key, so both render as editing.
    type(container, 1, 'B');
    fireEvent.click(getAllByText('保存')[1]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    // The delete finishes first; the save is answered by whatever key it
    // registered (the request carries the typed title).
    await server.respond('delete a');
    await server.respond(...[...server.pending.keys()]);

    // The key cannot tell the two rows apart: nothing is written anywhere.
    await waitFor(() => expect(onRows).toHaveBeenCalled());
    expect(onRows.mock.lastCall?.[0]).toMatchObject([
      { id: 'x', title: 'b' },
      { id: 'y', title: 'c' },
    ]);
  });

  it.each([
    ['a plain business key', (row: Row) => row.id],
    ['a business key with a fallback', (row: Row) => row.id ?? 0],
  ])(
    'still inserts a cached child row saved while the data changes with %s',
    async (_, rowKey) => {
      const server = createServer();
      const onRows = vi.fn();
      const actionRef = React.createRef<ActionType>();
      const Demo = () => {
        const [value, setValue] = useState<readonly Row[]>([
          { id: 'p', title: 'p', children: [] },
        ]);
        return (
          <>
            <button
              type="button"
              onClick={() =>
                setValue([...value, { id: 'x', title: 'x' }] as Row[])
              }
            >
              append-root
            </button>
            <EditableProTable<Row>
              actionRef={actionRef}
              rowKey={rowKey}
              columns={columns}
              expandable={{ defaultExpandAllRows: true }}
              value={value}
              onChange={(rows) => {
                onRows(rows);
                setValue(rows);
              }}
              recordCreatorProps={false}
              editable={{
                type: 'multiple',
                onSave: (key) => server.request(`save ${String(key)}`),
              }}
            />
          </>
        );
      };
      const { container, getAllByText, getByText } = render(<Demo />);
      await act(async () => {
        actionRef.current?.addEditRecord?.(
          { id: 0, title: 'child' },
          { parentKey: 'p', newRecordType: 'cache' },
        );
      });
      await waitFor(() => expect(inputValues(container)).toEqual(['child']));
      type(container, 0, 'CHILD');
      fireEvent.click(getAllByText('保存')[0]);
      await waitFor(() => expect(server.pending.size).toBe(1));
      // The parent appends an unrelated root row while the save is in flight.
      await act(async () => {
        fireEvent.click(getByText('append-root'));
      });
      await server.respond(...[...server.pending.keys()]);

      await waitFor(() =>
        expect(onRows.mock.lastCall?.[0]).toMatchObject([
          { id: 'p', children: [{ id: 0, title: 'CHILD' }] },
          { id: 'x', title: 'x' },
        ]),
      );
    },
  );

  it('compares the whole row before placing a keyless request', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState<readonly Row[]>([
        { title: 'a' },
        { title: 'same', note: 'original' },
        { title: 'same' },
      ] as Row[]);
      return (
        <EditableProTable<Row>
          rowKey="id"
          columns={[{ title: '标题', dataIndex: 'title' }, ...columns.slice(1)]}
          value={value}
          onChange={(rows) => {
            onRows(rows);
            setValue(rows);
          }}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: ['0', '1'],
            onSave: (key) => server.request(`save ${key}`),
            onDelete: (key) => server.request(`delete ${key}`),
          }}
        />
      );
    };
    const { container, getAllByText, findByText } = render(<Demo />);
    type(container, 1, 'SAVED');
    fireEvent.click(getAllByText('保存')[1]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    // The last row moves to position 1. It shares the title but not the
    // rest of its content, so it is a different row.
    await server.respond('delete 0');
    await server.respond('save 1');

    await waitFor(() => expect(onRows).toHaveBeenCalled());
    expect(onRows.mock.lastCall?.[0]).toMatchObject([
      { title: 'same', note: 'original' },
      { title: 'same' },
    ]);
  });

  it('still saves a keyless row that kept its position', async () => {
    const server = createServer();
    const onRows = vi.fn();
    const { container, getAllByText } = render(
      <KeylessTable server={server} onRows={onRows} />,
    );
    type(container, 1, 'B');
    fireEvent.click(getAllByText('保存')[1]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    type(container, 0, 'A');
    fireEvent.click(getAllByText('保存')[0]);
    await waitFor(() => expect(server.pending.size).toBe(2));
    // Saving a does not move b, so b's save still lands on b.
    await server.respond('save 0');
    await server.respond('save 1');

    await waitFor(() =>
      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { title: 'A' },
        { title: 'B' },
        { title: 'c' },
      ]),
    );
  });

  it('leaves editing when the row moves in the same commit', async () => {
    const server = createServer();
    const formRef = { current: undefined as ProFormInstance | undefined };
    const { container, getAllByText, findByText } = render(
      <FormTable server={server} formRef={formRef} />,
    );
    type(container, 1, 'TWO');
    fireEvent.click(getAllByText('保存')[1]);
    await waitFor(() => expect(server.pending.size).toBe(1));
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(server.pending.size).toBe(2));
    // 删除先写入数据，但在保存返回之前 React 还没有提交
    await act(async () => {
      server.pending.get('delete a')?.();
      for (let i = 0; i < 20; i++) await Promise.resolve();
      server.pending.get('save b')?.();
    });

    await waitFor(() =>
      expect(formRef.current?.getFieldValue('table')).toMatchObject([
        { id: 'b', title: 'TWO' },
        { id: 'c', title: 'three' },
      ]),
    );
    const inputs = container.querySelectorAll<HTMLInputElement>(
      '.ant-table-tbody input',
    );
    expect(Array.from(inputs, (input) => input.value)).toEqual(['three']);
  });

  it('passes the original key type to onCancel when a row is deleted', async () => {
    const onCancel = vi.fn(async () => {});
    const { getAllByText, findByText } = render(
      <EditableProTable<Row>
        rowKey="id"
        columns={columns}
        value={[{ id: 1, title: 'one' }]}
        recordCreatorProps={false}
        editable={{ type: 'multiple', editableKeys: [1], onCancel }}
      />,
    );
    fireEvent.click(getAllByText('删除')[0]);
    fireEvent.click(await findByText('确 定'));
    await waitFor(() => expect(onCancel).toHaveBeenCalled());
    expect((onCancel.mock.lastCall as unknown[])[0]).toBe(1);
  });

  describe('while a transition is suspended', () => {
    const never = new Promise<void>(() => {});
    const Suspended = ({ active }: { active: boolean }) => {
      if (active) throw never;
      return null;
    };
    let replace: () => void;
    const Transition = <T,>(props: {
      before: T;
      after: T;
      children: (value: T) => React.ReactNode;
    }) => {
      const [replaced, setReplaced] = useState(false);
      replace = () => startTransition(() => setReplaced(true));
      return (
        <Suspense fallback={null}>
          {props.children(replaced ? props.after : props.before)}
          <Suspended active={replaced} />
        </Suspense>
      );
    };

    it('saves a table row into the visible rows', async () => {
      const server = createServer();
      const onRows = vi.fn();
      const { container, getAllByText } = render(
        <Transition<Row[]>
          before={[
            { id: 1, title: 'one' },
            { id: 2, title: 'two' },
          ]}
          after={[
            { id: 1, title: 'one' },
            { id: 3, title: 'three' },
          ]}
        >
          {(value) => (
            <EditableProTable<Row>
              rowKey="id"
              columns={columns}
              value={value}
              onChange={onRows}
              recordCreatorProps={false}
              editable={{
                type: 'multiple',
                editableKeys: [1],
                onSave: server.request,
              }}
            />
          )}
        </Transition>,
      );
      type(container, 0, 'ONE');
      fireEvent.click(getAllByText('保存')[0]);
      await waitFor(() => expect(server.pending.size).toBe(1));
      await act(async () => replace());
      await server.respond('1');

      expect(onRows.mock.lastCall?.[0]).toMatchObject([
        { id: 1, title: 'ONE' },
        { id: 2, title: 'two' },
      ]);
    });

    it('saves a ProDescriptions field into the visible data', async () => {
      const server = createServer();
      const onRows = vi.fn();
      const { container } = render(
        <Transition<Record<string, string>>
          before={{ first: 'a', second: 'b' }}
          after={{ first: 'x', second: 'y' }}
        >
          {(value) => (
            <ProDescriptions
              dataSource={value}
              onDataSourceChange={onRows}
              columns={[
                { title: 'first', dataIndex: 'first' },
                { title: 'second', dataIndex: 'second' },
              ]}
              editable={{
                type: 'multiple',
                editableKeys: ['first'],
                onSave: server.request,
              }}
            />
          )}
        </Transition>,
      );
      fireEvent.change(container.querySelectorAll('input')[0], {
        target: { value: 'A' },
      });
      fireEvent.click(container.querySelectorAll('.anticon-check')[0]);
      await waitFor(() => expect(server.pending.size).toBe(1));
      await act(async () => replace());
      await server.respond('first');

      expect(onRows).toHaveBeenLastCalledWith({ first: 'A', second: 'b' });
    });
  });
});
