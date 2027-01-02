import { useControlledState } from '@rc-component/util';
import { message } from 'antd';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useIntl } from '../../provider/useIntl';
import type { AnyObject } from '../antdTypes';
import { conversionMomentValue } from '../conversionMomentValue';
import { useDeepCompareMemoize } from '../hooks/useDeepCompareEffect';
import { useRefFunction } from '../hooks/useRefFunction';
import useLazyKVMap from '../useLazyKVMap';
import { defaultActionRender } from './actions';
import { recordKeyToString } from './keys';
import type {
  ActionRenderConfig,
  ActionRenderFunction,
  EditableArrayProps,
  NewLineConfig,
  RecordKey,
} from './types';
import { useAddRecord } from './useAddRecord';
import { useCancelEdit } from './useCancelEdit';
import { useEditableIndex } from './useEditableIndex';
import { useRemoveRecord } from './useRemoveRecord';
import { useRowIndex } from './useRowIndex';
import { useSaveRecord } from './useSaveRecord';
import { useValuesChange } from './useValuesChange';

export {
  defaultActionRender,
  DeleteEditableAction,
  SaveEditableAction,
  type SaveEditableActionRef,
} from './actions';
export { isSameRecordKey, recordKeyToString } from './keys';
export { editableRowByKey } from './rows';
export type {
  ActionRenderConfig,
  ActionRenderFunction,
  ActionTypeText,
  AddLineOptions,
  NewLineConfig,
  RecordKey,
  RowEditableConfig,
  RowEditableType,
} from './types';

/**
 * 显示警告信息
 * @param messageStr
 */
const warning = (messageStr: React.ReactNode) => {
  return message.warning(messageStr);
};

/**
 * 一个方便的hooks 用于维护编辑的状态
 *
 * @param props
 */
export function useEditableArray<RecordType extends AnyObject>(
  props: EditableArrayProps<RecordType>,
) {
  const normalizeRowDateValues = useRefFunction(
    (row: RecordType | null | undefined) => {
      if (row == null || typeof row !== 'object') {
        return row as unknown as RecordType;
      }
      return conversionMomentValue(
        row,
        props.dateFormatter ?? 'string',
        {},
        false,
      ) as RecordType;
    },
  );

  // Internationalization
  const intl = useIntl();

  /**
   * 点击开始编辑之前的保存数据用的
   */
  const preEditRowRef = useRef<RecordType | null>(null);
  const preEditRowRefs = useRef<Map<string, RecordType | null>>(new Map());

  const [newLineRecordCache, setNewLineRecordCache] = useState<
    NewLineConfig<RecordType> | undefined
  >(undefined);

  const newLineRecordRef = useRef<NewLineConfig<RecordType>>();
  newLineRecordRef.current = newLineRecordCache;
  const { aliases, dataSourceKeyIndexMapRef, defaultGetRealIndex } =
    useRowIndex(props, preEditRowRefs);
  const editableType = props.type || 'single';

  const dataSourceRef = useRef(props.dataSource);
  const setDataSource = useRefFunction((dataSource: RecordType[]) => {
    // 同一个 tick 内可能连续写入多行，不能等到下一次渲染才更新
    dataSourceRef.current = dataSource;
    props.setDataSource(dataSource);
  });

  const [getRecordByKey] = useLazyKVMap(
    props.dataSource,
    props.childrenColumnName || 'children',
    props.getRowKey,
  );

  const [editableKeys, setEditableRowKeysInner] = useControlledState<
    React.Key[] | undefined
  >([], useDeepCompareMemoize(props.editableKeys));
  // 与 dataSourceRef 同理：同一个 tick 内可能连续退出多行的编辑状态
  const latestEditableKeysRef = useRef(editableKeys);
  // 只同步已经提交的数据，挂起或被丢弃的渲染不能影响正在进行的保存
  useLayoutEffect(() => {
    dataSourceRef.current = props.dataSource;
    latestEditableKeysRef.current = editableKeys;
  });
  const setEditableRowKeys = useCallback(
    (
      updater:
        | React.Key[]
        | undefined
        | ((prev: React.Key[] | undefined) => React.Key[] | undefined),
    ) => {
      if (typeof updater !== 'function')
        latestEditableKeysRef.current = updater;
      setEditableRowKeysInner((prev) => {
        const next =
          typeof updater === 'function'
            ? (
                updater as (
                  p: React.Key[] | undefined,
                ) => React.Key[] | undefined
              )(prev)
            : updater;
        const cleanKeys = next?.filter((key) => key !== undefined) ?? [];
        const editingRecords = cleanKeys
          .map((key) => getRecordByKey(key))
          .filter((k): k is RecordType => k !== undefined);
        // single 模式 onChange 第二参数语义是「当前编辑中的那一条 record」，
        // multiple 模式才是数组 —— 否则用户接到的永远是数组，没法靠 Array.isArray 区分。
        // 单选无在编辑项时回退到 undefined，与早期行为兼容。
        const editingPayload =
          editableType === 'single'
            ? (editingRecords[0] as RecordType | undefined)
            : editingRecords;
        props?.onChange?.(
          cleanKeys,
          editingPayload as RecordType | RecordType[],
        );
        return next;
      });
    },
    [props.onChange, getRecordByKey, editableType],
  );

  const previousDataSourceRef = useRef(props.dataSource);

  // A cache-mode row is intentionally absent from dataSource. If a populated
  // table is explicitly replaced with an empty array, however, that is a table
  // reset and the cached row must not keep blocking the next add. Requiring a
  // previously populated source avoids treating an initially empty remote
  // table as reset while its first request is still loading (#6992).
  useEffect(() => {
    const previousDataSource = previousDataSourceRef.current;
    previousDataSourceRef.current = props.dataSource;
    if (
      previousDataSource.length === 0 ||
      props.dataSource.length > 0 ||
      !newLineRecordRef.current
    ) {
      return;
    }
    setNewLineRecordCache(undefined);
    newLineRecordRef.current = undefined;
    preEditRowRef.current = null;
    preEditRowRefs.current.clear();
    setEditableRowKeys([]);
  }, [props.dataSource]);

  const { isEditable, editableKeysRef } = useEditableIndex(
    editableKeys,
    props.getRowKey,
  );
  /**
   * 验证是否可以开始编辑
   */
  const validateCanStartEdit = useRefFunction((): boolean => {
    // 按最新的编辑键判断：同一个批次里刚新增的行还没提交，single 模式下不能同时编辑两行
    const latestKeys = latestEditableKeysRef.current;
    const hasEditableKeys = latestKeys && latestKeys.length > 0;
    if (
      hasEditableKeys &&
      editableType === 'single' &&
      props.onlyOneLineEditorAlertMessage !== false
    ) {
      warning(
        props.onlyOneLineEditorAlertMessage ||
          intl.getMessage(
            'editableTable.onlyOneLineEditor',
            '只能同时编辑一行',
          ),
      );
      return false;
    }
    return true;
  });

  /**
   * 查找记录
   * #8662/#7859/#8861 递归搜索嵌套 children：旧实现只查顶层 dataSource，
   * 子行永远查不到 —— onValuesChange 的 record 丢失业务 id、取消编辑时
   * 因快照查不到被误判为新增行而触发 onDelete。
   */
  const findRecordByKey = useRefFunction(
    (recordKey: React.Key, records?: RecordType[]): RecordType | null => {
      const recordKeyStr = recordKey?.toString();
      if (recordKeyStr == null) return null;
      // #8662 用 visited 防止循环引用的 children 导致无限递归
      const visited = new Set<unknown>();
      const walk = (list?: RecordType[]): RecordType | null => {
        if (!list || visited.has(list)) return null;
        visited.add(list);
        for (let i = 0; i < list.length; i++) {
          const recordData = list[i];
          if (
            props.getRowKey(recordData, -1)?.toString() === recordKeyStr ||
            props.getRowKey(recordData, i)?.toString() === recordKeyStr
          ) {
            return recordData;
          }
          const children =
            props.childrenColumnName &&
            (recordData as Record<string, unknown>)?.[props.childrenColumnName];
          if (Array.isArray(children)) {
            const found = walk(children);
            if (found) return found;
          }
        }
        return null;
      };
      return walk(records ?? props.dataSource) ?? null;
    },
  );

  /**
   * 进入编辑状态
   */
  const startEditable = useRefFunction(
    (recordKey: React.Key, record?: RecordType) => {
      if (!validateCanStartEdit()) {
        return false;
      }

      // 按最新的编辑键查重和追加：同一个批次里刚被清空的行不能再从已提交的值里带回来，
      // 校验已经按最新的键放行，这里要和它一致
      const latestKeys = latestEditableKeysRef.current ?? [];
      const isAlreadyEditable = latestKeys.some(
        (key) => key === recordKey || key?.toString() === recordKey?.toString(),
      );

      if (!isAlreadyEditable) {
        setEditableRowKeys([...latestKeys, recordKey]);
      }

      preEditRowRef.current = record ?? findRecordByKey(recordKey) ?? null;
      const recordKeyStr = recordKeyToString(recordKey)?.toString();
      if (recordKeyStr != null) {
        preEditRowRefs.current.set(recordKeyStr, preEditRowRef.current);
      }

      return true;
    },
  );

  const session = {
    dataSourceRef,
    setDataSource,
    dataSourceKeyIndexMapRef,
    newLineRecordRef,
    preEditRowRefs,
    editableKeys,
    latestEditableKeysRef,
  };

  const { cancelEditable, finishSave, resolveFormInstance } = useCancelEdit(
    props,
    {
      ...session,
      latestEditableKeysRef,
      setEditableRowKeys,
      newLineRecordCache,
      setNewLineRecordCache,
      preEditRowRef,
      findRecordByKey,
      defaultGetRealIndex,
    },
  );
  const onValuesChange = useValuesChange(props, {
    ...session,
    newLineRecordCache,
    findRecordByKey,
    normalizeRowDateValues,
  });
  const { saveRefsMap, saveEditable, actionSaveRef } = useSaveRecord(props, {
    ...session,
    finishSave,
    normalizeRowDateValues,
  });
  const addEditRecord = useAddRecord(props, {
    ...session,
    validateCanStartEdit,
    setEditableRowKeys,
    setNewLineRecordCache,
  });
  const actionDeleteRef = useRemoveRecord(
    props,
    cancelEditable,
    resolveFormInstance,
    session,
  );
  const saveText =
    props?.saveText || intl.getMessage('editableTable.action.save', '保存');
  const deleteText =
    props?.deleteText || intl.getMessage('editableTable.action.delete', '删除');
  const cancelText =
    props?.cancelText || intl.getMessage('editableTable.action.cancel', '取消');

  const actionCancelRef = useRefFunction(
    async (
      recordKey: RecordKey,
      editRow: RecordType & {
        index?: number;
      },
      originRow: RecordType & { index?: number },
      newLine?: NewLineConfig<RecordType>,
    ) => {
      const res = await props?.onCancel?.(
        recordKey,
        editRow,
        originRow,
        newLine,
      );
      return res;
    },
  );

  // 如果传入了自定义的actionRender，使用useRefFunction以确保内部的事件处理函数可以访问最新的state
  const existCustomActionRender =
    props.actionRender && typeof props.actionRender === 'function';
  const customActionRender = existCustomActionRender
    ? props.actionRender
    : () => {};
  const customActionRenderRef = useRefFunction(
    customActionRender as ActionRenderFunction<RecordType>,
  );

  const actionRender = (row: RecordType & { index: number }) => {
    const key = props.getRowKey(row, row.index);
    const config: ActionRenderConfig<RecordType> = {
      saveText,
      cancelText,
      deleteText,
      addEditRecord,
      recordKey: key,
      cancelEditable,
      index: row.index,
      tableName: props.tableName,
      rowNamePath: props.getRealIndex?.(row) ?? defaultGetRealIndex(row) ?? key,
      newLineConfig: newLineRecordCache,
      onCancel: actionCancelRef,
      onDelete: actionDeleteRef,
      onSave: actionSaveRef,
      editableKeys,
      setEditableRowKeys,
      preEditRowRef,
      preEditRowRefs,
      deletePopconfirmMessage:
        props.deletePopconfirmMessage ||
        `${intl.getMessage('deleteThisLine', '删除此项')}?`,
    };

    // Resolve positions from this render. Publish the handle only once React
    // commits the action, so an abandoned reorder cannot replace a live ref.
    const rowKey = recordKeyToString(key);
    const saveKey = props.tableName ? (aliases.get(rowKey) ?? rowKey) : rowKey;
    const renderResult = defaultActionRender<RecordType>(
      row,
      config,
      (handle) => {
        if (handle) saveRefsMap.current.set(saveKey, handle);
        else saveRefsMap.current.delete(saveKey);
      },
    );
    if (existCustomActionRender)
      return customActionRenderRef(row, config, {
        save: renderResult.save,
        delete: renderResult.delete,
        cancel: renderResult.cancel,
      });
    return [renderResult.save, renderResult.delete, renderResult.cancel];
  };

  const getRealIndex = props.getRealIndex ?? defaultGetRealIndex;

  return {
    editableKeys,
    setEditableRowKeys,
    isEditable,
    actionRender,
    startEditable,
    cancelEditable,
    addEditRecord,
    saveEditable,
    newLineRecord: newLineRecordCache,
    preEditableKeys: editableKeysRef,
    onValuesChange,
    getRealIndex,
  };
}

export type UseEditableType = typeof useEditableArray;

export type UseEditableUtilType<T extends object = object> = ReturnType<
  typeof useEditableArray<T>
>;
