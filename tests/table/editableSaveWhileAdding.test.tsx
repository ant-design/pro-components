import type { ProFormInstance } from '@ant-design/pro-components';
import { EditableProTable, ProForm } from '@ant-design/pro-components';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type Row = { id: string; title?: string; children?: Row[] };

const rows: Row[] = [
  { id: 'a', title: 'one' },
  { id: 'b', title: 'two' },
];

type Creator = {
  position?: 'top' | 'bottom';
  parentKey?: () => React.Key;
};

function setup(creator: Creator = {}, name?: string) {
  const formRef: React.MutableRefObject<ProFormInstance | undefined> = {
    current: undefined,
  };
  const onChange = vi.fn();
  const Table = () => {
    const [keys, setKeys] = useState<React.Key[]>(['a']);
    const [value, setValue] = useState<readonly Row[]>(rows);
    return (
      <EditableProTable<Row>
        rowKey="id"
        name={name}
        columns={[
          { title: '标题', dataIndex: 'title' },
          { title: '操作', valueType: 'option', render: () => null },
        ]}
        expandable={{ defaultExpandAllRows: true }}
        recordCreatorProps={{
          newRecordType: 'cache',
          creatorButtonText: '新增一行',
          record: () => ({ id: 'new' }),
          ...creator,
        }}
        {...(name ? {} : { value })}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
        editable={{
          type: 'multiple',
          editableKeys: keys,
          onChange: setKeys,
        }}
      />
    );
  };
  const wrapper = render(
    name ? (
      <ProForm
        formRef={formRef}
        submitter={false}
        initialValues={{ [name]: rows }}
      >
        <Table />
      </ProForm>
    ) : (
      <Table />
    ),
  );
  const editor = (index: number) =>
    wrapper.container.querySelectorAll<HTMLInputElement>(
      '.ant-table-tbody input',
    )[index];
  return {
    container: wrapper.container,
    data: () => onChange.mock.lastCall?.[0],
    add: async () => {
      fireEvent.click(wrapper.getByText('新增一行'));
      await waitFor(() => expect(editor(1)).toBeTruthy());
    },
    type: (index: number, value: string) =>
      fireEvent.change(editor(index), { target: { value } }),
    save: async (index: number) => {
      const calls = onChange.mock.calls.length;
      await act(async () => {
        fireEvent.click(wrapper.getAllByText('保存')[index]);
      });
      await waitFor(() =>
        expect(onChange.mock.calls.length).toBeGreaterThan(calls),
      );
    },
  };
}

afterEach(() => {
  cleanup();
});

describe('EditableProTable: save a row while adding another', () => {
  it('keeps the saved row, then adds the new one', async () => {
    const { add, type, save, data } = setup();
    await add();
    type(0, 'ONE');
    type(1, 'three');

    await save(0);
    expect(data()).toMatchObject([
      { id: 'a', title: 'ONE' },
      { id: 'b', title: 'two' },
    ]);

    await save(0);
    expect(data()).toMatchObject([
      { id: 'a', title: 'ONE' },
      { id: 'b', title: 'two' },
      { id: 'new', title: 'three' },
    ]);
  });

  it('does not move the saved row under the parent of the new one', async () => {
    const { add, type, save, data } = setup({ parentKey: () => 'b' });
    await add();
    type(0, 'ONE');
    type(1, 'child');

    await save(0);
    expect(data()).toHaveLength(2);
    expect(data()).toMatchObject([
      { id: 'a', title: 'ONE' },
      { id: 'b', title: 'two' },
    ]);

    await save(0);
    expect(data()).toMatchObject([
      { id: 'a', title: 'ONE' },
      { id: 'b', title: 'two', children: [{ id: 'new', title: 'child' }] },
    ]);
  });

  it('keeps the saved row of a table bound to a form', async () => {
    const { add, type, save, data } = setup({}, 'table');
    await add();
    type(0, 'ONE');
    type(1, 'three');

    await save(0);
    expect(data()).toMatchObject([
      { id: 'a', title: 'ONE' },
      { id: 'b', title: 'two' },
    ]);
  });

  it('adds the new row of a table bound to a form only once', async () => {
    const { add, type, save, data, container } = setup({}, 'table');
    await add();
    type(1, 'three');

    await save(1);
    expect(data()).toHaveLength(3);
    expect(data()[2]).toMatchObject({ id: 'new', title: 'three' });
    // 只剩第一行仍在编辑，新增行的缓存已清除
    expect(container.querySelectorAll('.ant-table-row')).toHaveLength(3);
    expect(container.querySelectorAll('.ant-table-tbody input')).toHaveLength(
      1,
    );
  });
});
