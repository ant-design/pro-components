import type { FormListActionType } from '@ant-design/pro-components';
import { ProForm, ProFormList, ProFormText } from '@ant-design/pro-components';
import { act, render } from '@testing-library/react';
import type { FormInstance } from 'antd';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { waitForWaitTime } from '../util';

describe('ProFormList actionRef guards & callbacks (#8939)', () => {
  it('actionRef.add/remove 应触发 actionGuard 与 onAfterAdd/onAfterRemove', async () => {
    const actionRef = React.createRef<FormListActionType<any>>();
    const beforeAddRow = vi.fn(async () => true);
    const beforeRemoveRow = vi.fn(async () => true);
    const onAfterAdd = vi.fn();
    const onAfterRemove = vi.fn();

    render(
      <ProForm>
        <ProFormList
          name="users"
          label="用户"
          actionRef={actionRef as any}
          actionGuard={{ beforeAddRow, beforeRemoveRow }}
          onAfterAdd={onAfterAdd}
          onAfterRemove={onAfterRemove}
          initialValue={[{ name: '1111' }]}
        >
          <ProFormText name="name" label="姓名" />
        </ProFormList>
      </ProForm>,
    );

    await waitForWaitTime(100);
    expect(actionRef.current).toBeTruthy();

    // actionRef.add 应触发 beforeAddRow + onAfterAdd
    await actionRef.current?.add({ name: '2222' }, 1);
    await waitForWaitTime(100);

    expect(beforeAddRow).toHaveBeenCalledWith({ name: '2222' }, 1, 1);
    expect(onAfterAdd).toHaveBeenCalledWith({ name: '2222' }, 1, 2);
    expect(actionRef.current?.getList()?.length).toBe(2);

    // actionRef.remove 应触发 beforeRemoveRow + onAfterRemove
    await actionRef.current?.remove(1);
    await waitForWaitTime(100);

    // beforeRemoveRow 第二参数为 remove 时的 count(移除前行数)
    expect(beforeRemoveRow).toHaveBeenCalledWith(1, 2);
    // onAfterRemove 第二参数为移除后的 count
    expect(onAfterRemove).toHaveBeenCalledWith(1, 1);
    expect(actionRef.current?.getList()?.length).toBe(1);

    // 连续调用时使用即时更新的行数；批量删除按实际索引数扣减。
    const firstAdd = actionRef.current?.add({ name: '3333' });
    const secondAdd = actionRef.current?.add({ name: '4444' });
    await Promise.all([firstAdd, secondAdd]);
    expect(onAfterAdd).toHaveBeenLastCalledWith({ name: '4444' }, undefined, 3);

    await actionRef.current?.remove([1, 2, 99, 99]);
    expect(beforeRemoveRow).toHaveBeenLastCalledWith([1, 2, 99, 99], 3);
    expect(onAfterRemove).toHaveBeenLastCalledWith([1, 2, 99, 99], 1);
  });

  it('removes the confirmed row after another row moves into its position', async () => {
    const actions: React.MutableRefObject<
      FormListActionType<{ name: string }> | undefined
    > = { current: undefined };
    const onAfterRemove = vi.fn();
    let confirm!: (approved: boolean) => void;
    const confirmation = new Promise<boolean>((resolve) => {
      confirm = resolve;
    });
    render(
      <ProForm>
        <ProFormList
          name="users"
          actionRef={actions}
          onAfterRemove={onAfterRemove}
          initialValue={[{ name: 'Alice' }, { name: 'Bob' }]}
          actionGuard={{ beforeRemoveRow: () => confirmation }}
        >
          <ProFormText name="name" />
        </ProFormList>
      </ProForm>,
    );

    const removing = actions.current!.remove(0);
    const duplicate = actions.current!.remove(0);
    act(() => actions.current!.move(0, 1));
    await act(async () => {
      confirm(true);
      await Promise.all([removing, duplicate]);
    });

    expect(actions.current!.getList()).toEqual([{ name: 'Bob' }]);
    expect(onAfterRemove).toHaveBeenCalledTimes(1);
    expect(onAfterRemove).toHaveBeenCalledWith(0, 1);
  });

  it('removes a row added by setFieldValue before the next render', async () => {
    const actions: React.MutableRefObject<
      FormListActionType<{ name: string }> | undefined
    > = { current: undefined };
    const formRef = React.createRef<FormInstance>();
    const onAfterRemove = vi.fn();
    let confirm!: (approved: boolean) => void;
    const confirmation = new Promise<boolean>((resolve) => {
      confirm = resolve;
    });
    render(
      <ProForm formRef={formRef}>
        <ProFormList
          name="users"
          actionRef={actions}
          onAfterRemove={onAfterRemove}
          initialValue={[{ name: 'Alice' }]}
          actionGuard={{ beforeRemoveRow: () => confirmation }}
        >
          <ProFormText name="name" />
        </ProFormList>
      </ProForm>,
    );

    formRef.current!.setFieldValue('users', [
      { name: 'Alice' },
      { name: 'Bob' },
      { name: 'Carol' },
    ]);
    const removing = actions.current!.remove([0, 1, 2]);
    const duplicate = actions.current!.remove([0, 1, 2]);
    act(() => actions.current!.move(2, 0));
    await act(async () => {
      confirm(true);
      await Promise.all([removing, duplicate]);
    });

    expect(actions.current!.getList()).toEqual([]);
    expect(onAfterRemove).toHaveBeenCalledTimes(1);
    expect(onAfterRemove).toHaveBeenCalledWith([0, 1, 2], 0);
  });

  it('does not remove a shared row after the confirmed row is replaced', async () => {
    const actions: React.MutableRefObject<
      FormListActionType<{ name: string }> | undefined
    > = { current: undefined };
    const formRef = React.createRef<FormInstance>();
    const shared = { name: 'Bob' };
    let confirm!: (approved: boolean) => void;
    const confirmation = new Promise<boolean>((resolve) => {
      confirm = resolve;
    });
    render(
      <ProForm formRef={formRef}>
        <ProFormList
          name="users"
          actionRef={actions}
          initialValue={[{ name: 'Alice' }]}
          actionGuard={{ beforeRemoveRow: () => confirmation }}
        >
          <ProFormText name="name" />
        </ProFormList>
      </ProForm>,
    );

    formRef.current!.setFieldValue('users', [
      { name: 'Alice' },
      shared,
      shared,
    ]);
    const removing = actions.current!.remove(2);
    await act(async () => {
      await Promise.resolve();
      formRef.current!.setFieldValue(['users', 2], { name: 'Carol' });
    });
    await act(async () => {
      confirm(true);
      await removing;
    });

    expect(actions.current!.getList()).toEqual([{ name: 'Alice' }, shared]);
  });

  it('adds a row when the list value is an empty string', async () => {
    const actions: React.MutableRefObject<
      FormListActionType<{ name: string }> | undefined
    > = { current: undefined };
    const onAfterAdd = vi.fn();
    render(
      <ProForm initialValues={{ users: '' }}>
        <ProFormList name="users" actionRef={actions} onAfterAdd={onAfterAdd}>
          <ProFormText name="name" />
        </ProFormList>
      </ProForm>,
    );

    await act(async () => {
      await actions.current!.add({ name: 'Bob' });
    });

    expect(actions.current!.getList()).toEqual([{ name: 'Bob' }]);
    expect(onAfterAdd).toHaveBeenCalledWith({ name: 'Bob' }, undefined, 1);
  });

  it('counts a non-array list value as zero rows', async () => {
    const actions: React.MutableRefObject<
      FormListActionType<{ name: string }> | undefined
    > = { current: undefined };
    const formRef = React.createRef<FormInstance>();
    const onAfterRemove = vi.fn();
    const beforeAddRow = vi.fn(async () => true);
    render(
      <ProForm formRef={formRef}>
        <ProFormList
          name="users"
          actionRef={actions}
          onAfterRemove={onAfterRemove}
          actionGuard={{ beforeAddRow }}
        >
          <ProFormText name="name" />
        </ProFormList>
      </ProForm>,
    );

    formRef.current!.setFieldValue('users', 'abc');
    await act(async () => {
      await actions.current!.remove([]);
    });
    expect(onAfterRemove).toHaveBeenLastCalledWith([], 0);

    await act(async () => {
      await actions.current!.add({ name: 'Bob' }, 0);
    });
    expect(beforeAddRow).toHaveBeenLastCalledWith({ name: 'Bob' }, 0, 0);
  });

  it.each(['abc', 1])(
    'treats the list value %s as an empty list',
    async (value) => {
      const actions: React.MutableRefObject<
        FormListActionType<{ name: string }> | undefined
      > = { current: undefined };
      const formRef = React.createRef<FormInstance>();
      render(
        <ProForm formRef={formRef}>
          <ProFormList name="users" actionRef={actions}>
            <ProFormText name="name" />
          </ProFormList>
        </ProForm>,
      );

      formRef.current!.setFieldValue('users', value);

      act(() => actions.current!.move(0, 1));
      expect(actions.current!.getList()).toEqual([]);

      await act(async () => {
        await actions.current!.add({ name: 'Bob' }, 0);
      });
      expect(actions.current!.getList()).toEqual([{ name: 'Bob' }]);
    },
  );

  it('recounts rows when adding right after a non-array value is set', async () => {
    const actions: React.MutableRefObject<
      FormListActionType<{ name: string }> | undefined
    > = { current: undefined };
    const formRef = React.createRef<FormInstance>();
    const onAfterAdd = vi.fn();
    const beforeAddRow = vi.fn(async () => true);
    render(
      <ProForm formRef={formRef}>
        <ProFormList
          name="users"
          actionRef={actions}
          initialValue={[{ name: 'Alice' }, { name: 'Bob' }]}
          onAfterAdd={onAfterAdd}
          actionGuard={{ beforeAddRow }}
        >
          <ProFormText name="name" />
        </ProFormList>
      </ProForm>,
    );

    formRef.current!.setFieldValue('users', 'abc');
    await act(async () => {
      await actions.current!.add({ name: 'Carol' });
    });

    expect(actions.current!.getList()).toEqual([{ name: 'Carol' }]);
    expect(beforeAddRow).toHaveBeenLastCalledWith(
      { name: 'Carol' },
      undefined,
      0,
    );
    expect(onAfterAdd).toHaveBeenLastCalledWith(
      { name: 'Carol' },
      undefined,
      1,
    );
  });

  it('actionRef.add 被 beforeAddRow 拦截时不新增也不触发 onAfterAdd', async () => {
    const actionRef = React.createRef<FormListActionType<any>>();
    const onAfterAdd = vi.fn();

    render(
      <ProForm>
        <ProFormList
          name="users"
          label="用户"
          actionRef={actionRef as any}
          actionGuard={{ beforeAddRow: async () => false }}
          onAfterAdd={onAfterAdd}
        >
          <ProFormText name="name" label="姓名" />
        </ProFormList>
      </ProForm>,
    );

    await waitForWaitTime(100);

    await actionRef.current?.add({ name: '2222' }, 0);
    await waitForWaitTime(100);

    expect(onAfterAdd).not.toHaveBeenCalled();
    expect(actionRef.current?.getList()?.length ?? 0).toBe(0);
  });
});
