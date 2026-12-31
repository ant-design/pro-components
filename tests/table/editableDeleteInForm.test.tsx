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

type Row = { id: string; title?: string };

const rows: Row[] = [
  { id: 'a', title: 'one' },
  { id: 'b', title: 'two' },
  { id: 'c', title: 'three' },
];

function renderTable() {
  const formRef = React.createRef<ProFormInstance>() as React.MutableRefObject<
    ProFormInstance | undefined
  >;
  const onChange = vi.fn();
  const Demo = () => {
    const [keys, setKeys] = useState<React.Key[]>(['a', 'b', 'c']);
    return (
      <ProForm
        formRef={formRef}
        submitter={false}
        initialValues={{ table: rows }}
      >
        <EditableProTable<Row>
          rowKey="id"
          name="table"
          columns={[
            { title: '标题', dataIndex: 'title' },
            { title: '操作', valueType: 'option', render: () => null },
          ]}
          recordCreatorProps={false}
          onChange={onChange}
          editable={{
            type: 'multiple',
            editableKeys: keys,
            onChange: setKeys,
          }}
        />
      </ProForm>
    );
  };
  const wrapper = render(<Demo />);
  const inputs = () =>
    Array.from(
      wrapper.container.querySelectorAll<HTMLInputElement>(
        '.ant-table-tbody input',
      ),
    );
  return {
    ...wrapper,
    onChange,
    inputs,
    formRows: () => formRef.current?.getFieldValue('table'),
    deleteRow: async (index: number) => {
      fireEvent.click(wrapper.getAllByText('删除')[index]);
      const confirm = await wrapper.findByText('确 定');
      await act(async () => {
        fireEvent.click(confirm);
      });
    },
  };
}

afterEach(() => {
  cleanup();
});

describe('EditableProTable with name: delete a row', () => {
  it.each([
    ['first', 0, ['b', 'c']],
    ['middle', 1, ['a', 'c']],
    ['last', 2, ['a', 'b']],
  ])('removes the %s row from the form', async (_, index, ids) => {
    const { deleteRow, formRows, onChange, inputs } = renderTable();

    await deleteRow(index);

    const expected = rows.filter((row) => ids.includes(row.id));
    await waitFor(() => expect(formRows()).toEqual(expected));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(expected);
    expect(inputs().map((input) => input.value)).toEqual(
      expected.map((row) => row.title),
    );
  });

  it('keeps unsaved input of the other rows', async () => {
    const { deleteRow, formRows, inputs } = renderTable();
    fireEvent.change(inputs()[1], { target: { value: 'TWO' } });

    await deleteRow(0);

    await waitFor(() =>
      expect(formRows()).toMatchObject([
        { id: 'b', title: 'TWO' },
        { id: 'c', title: 'three' },
      ]),
    );
    expect(inputs().map((input) => input.value)).toEqual(['TWO', 'three']);
  });
});
