import type { ProColumns, ProFormInstance } from '@ant-design/pro-components';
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
} from '@testing-library/react';
import React, { startTransition, Suspense, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type RecordKey = React.Key | React.Key[];

/** name 模式下表格以数组位置为 key，业务 key 用字符串 */
type Row = { id: number | string; title: string };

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
    onCancel,
  }: {
    server: ReturnType<typeof createServer>;
    formRef: React.MutableRefObject<ProFormInstance | undefined>;
    rows?: Row[];
    onCancel?: (key: RecordKey) => Promise<unknown>;
  }) => {
    const [keys, setKeys] = useState<React.Key[]>(rows.map((row) => row.id));
    return (
      <ProForm
        formRef={formRef}
        submitter={false}
        initialValues={{ table: rows }}
      >
        <EditableProTable<Row>
          rowKey="id"
          name="table"
          columns={columns}
          recordCreatorProps={false}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: setKeys,
            onSave: (_key, row) => server.request(`save ${row.id}`),
            onDelete: (_key, row) => server.request(`delete ${row.id}`),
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

  it('does not cancel another row when a delete moves a row onto its key', async () => {
    const server = createServer();
    const onCancel = vi.fn(async () => {});
    const { container, getAllByText, findByText } = render(
      <FormTable
        server={server}
        formRef={{ current: undefined }}
        onCancel={onCancel}
        rows={[
          { id: 'a', title: 'one' },
          { id: 'b', title: 'two' },
          { id: 'c', title: 'three' },
          { id: '1', title: 'four' },
        ]}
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
