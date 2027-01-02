import { set } from '@rc-component/util';
import type { FormInstance } from 'antd';
import type React from 'react';
import type { AnyObject } from '../antdTypes';
import { useRefFunction } from '../hooks/useRefFunction';
import { isSameRecordKey, normalizeNamePath, recordKeyToString } from './keys';
import type {
  EditableArrayProps,
  EditSession,
  NewLineConfig,
  RecordKey,
} from './types';
export function useCancelEdit<RecordType extends AnyObject>(
  props: EditableArrayProps<RecordType>,
  {
    dataSourceKeyIndexMapRef,
    editableKeys,
    latestEditableKeysRef,
    setEditableRowKeys,
    newLineRecordCache,
    setNewLineRecordCache,
    preEditRowRef,
    preEditRowRefs,
    findRecordByKey,
    defaultGetRealIndex,
  }: Pick<
    EditSession<RecordType>,
    'dataSourceKeyIndexMapRef' | 'editableKeys' | 'preEditRowRefs'
  > & {
    latestEditableKeysRef: React.MutableRefObject<React.Key[] | undefined>;
    setEditableRowKeys: (keys: React.Key[]) => void;
    newLineRecordCache?: NewLineConfig<RecordType>;
    setNewLineRecordCache: (
      value: NewLineConfig<RecordType> | undefined,
    ) => void;
    preEditRowRef: React.MutableRefObject<RecordType | null>;
    findRecordByKey: (key: React.Key) => RecordType | null;
    defaultGetRealIndex: (
      record: RecordType,
    ) => number | React.Key[] | undefined;
  },
) {
  /**
   * 清理编辑状态
   */
  const clearEditableState = useRefFunction((recordKey: RecordKey) => {
    const relayKey = recordKeyToString(recordKey);
    const relayKeyStr = relayKey != null ? relayKey.toString() : null;
    if (relayKeyStr == null) {
      return;
    }
    const newKeys =
      latestEditableKeysRef.current?.filter(
        (key) => key?.toString() !== relayKeyStr && key !== relayKey,
      ) ?? [];
    preEditRowRefs.current.delete(relayKeyStr);
    setEditableRowKeys(newKeys);
  });

  /**
   * 拿到当前关联的 form 实例（兼容 props.form / props.formProps.formRef 两种入口）
   */
  const resolveFormInstance = useRefFunction(
    (): FormInstance<Record<string, unknown>> | undefined => {
      const formRef = props.formProps?.formRef as
        | React.MutableRefObject<
            FormInstance<Record<string, unknown>> | undefined
          >
        | undefined;
      return formRef?.current || props.form;
    },
  );

  /**
   * 若当前 recordKey 命中 newLineRecordCache，则返回该缓存供 onCancel 使用
   */
  const matchNewLineConfig = useRefFunction(
    (recordKey: RecordKey): NewLineConfig<RecordType> | undefined => {
      if (!newLineRecordCache) return undefined;
      const cacheRecordKey = newLineRecordCache.options?.recordKey;
      if (cacheRecordKey == null) return undefined;
      return isSameRecordKey(cacheRecordKey, recordKey)
        ? newLineRecordCache
        : undefined;
    },
  );

  /**
   * cancelEditable 子步骤 1：调用用户 onCancel（仅用于测试与外部 actionRef.cancel 入口；
   * UI 上点取消会走 CancelEditableAction）
   */
  const getSnapshot = (key: RecordKey) => {
    const id = String(recordKeyToString(key));
    return preEditRowRefs.current.has(id)
      ? preEditRowRefs.current.get(id)
      : preEditRowRef.current;
  };

  const tryRunOnCancel = useRefFunction(async (recordKey: RecordKey) => {
    if (!props.onCancel) return;
    const keyForFind = Array.isArray(recordKey) ? recordKey[0] : recordKey;
    const record = findRecordByKey(keyForFind);
    const originRow = getSnapshot(recordKey);
    const newLineConfig = matchNewLineConfig(recordKey);
    const fallback =
      record || newLineConfig?.defaultValue || ({} as RecordType);
    try {
      await props.onCancel(
        recordKey,
        fallback,
        originRow || fallback,
        newLineConfig,
      );
    } catch (error) {
      // onCancel 抛异常不应阻断后续清理
      console.error('onCancel error:', error);
    }
  });

  /**
   * cancelEditable 子步骤 2：当本次取消的 recordKey 命中 newLineRecordCache 时清空缓存
   */
  const tryClearNewLineCache = useRefFunction((recordKey: RecordKey) => {
    if (!newLineRecordCache) return;
    if (isSameRecordKey(newLineRecordCache.options.recordKey, recordKey)) {
      setNewLineRecordCache(undefined);
    }
  });

  /**
   * cancelEditable 子步骤 3：把 form 中该行的字段恢复为编辑前的快照（name 模式）
   * 或直接清空（非 name 模式），并重置 preEditRowRef
   */
  const tryRestoreFormFields = useRefFunction((recordKey: RecordKey) => {
    const originRow = getSnapshot(recordKey);

    try {
      const form = resolveFormInstance();
      if (!form) return;

      if (props.tableName) {
        if (
          !originRow ||
          !isSameRecordKey(props.getRowKey(originRow, -1), recordKey)
        )
          return;
        // name 模式：把该行字段值恢复成进入编辑前的快照
        // #fix OOM：表单字段的行路径段是 indexKey（如 '0'），而这里拿到的
        // recordKey 可能是业务 rowKey（如 '624748504'，mappedKey 重试后的方向）。
        // 直接用业务 key 构建路径会在 form store 中写出 table.624748504 嵌套值，
        // 该多余分支会随 onValuesChange → updateDataSourceWithEditableRows →
        // editableRowByKey('624748504') → setDataSource 每轮新增一行 → 渲染/
        // 数据反馈无限循环（heap OOM）。必须先映射回 indexKey 再写入。
        const recordKeyStr = recordKeyToString(recordKey)?.toString();
        const indexKey =
          recordKeyStr != null
            ? dataSourceKeyIndexMapRef.current.get(recordKeyStr)
            : undefined;
        // 双向映射表里 get(recordKey) 可能返回业务 key 方向（map.set(indexKey, recordKey)），
        // 需要甄别：form 行路径段恒为纯 index 形态，若映射结果是 recordKey 自身或
        // 无法确认时，回退到「从 originRow 反查 index」
        // 优先使用完整的真实路径。嵌套行会得到
        // `[parentIndex, childrenColumnName, childIndex, ...]`，必须保留数组段，
        // Array#toString 会错误地产生单个 `0,children,1` 字段名
        let rowPathKey: React.Key | React.Key[] | undefined =
          props.getRealIndex?.(originRow) ?? defaultGetRealIndex(originRow);
        if (rowPathKey == null) {
          const mappedIndexKey = indexKey?.toString();
          if (mappedIndexKey?.includes('_')) {
            rowPathKey = mappedIndexKey
              .split('_')
              .flatMap((segment, index) =>
                index === 0
                  ? [segment]
                  : [props.childrenColumnName || 'children', segment],
              );
          } else {
            rowPathKey = mappedIndexKey ?? recordKeyStr ?? '';
          }
        }
        const namePath = normalizeNamePath(
          props.tableName,
          rowPathKey,
        ) as string[];
        form.setFieldsValue(set({}, namePath, originRow));
      } else {
        // 非 name 模式：字段以 `{ [recordKey]: { [dataIndex]: value } }` 嵌套存储，
        // 直接清空整个嵌套对象，避免下次渲染仍展示输入框残留
        const recordKeyStr = recordKeyToString(recordKey)?.toString();
        if (recordKeyStr == null) return;
        try {
          form.resetFields([[recordKeyStr]]);
          form.setFieldsValue({ [recordKeyStr]: undefined });
        } catch (error) {
          console.warn('Failed to clear form fields in cancelEditable:', error);
        }
      }
    } catch (error) {
      console.warn('Failed to reset form fields in cancelEditable:', error);
    }

    if (originRow === preEditRowRef.current) preEditRowRef.current = null;
  });

  /**
   * 退出编辑状态
   *
   * 保存和取消都要清理编辑状态。只有取消操作才通知 onCancel 并恢复原值。
   */
  const finishEdit = useRefFunction(
    async (
      recordKey: RecordKey,
      operation: 'save' | 'cancel',
      needReTry = true,
    ): Promise<boolean> => {
      const relayKey = recordKeyToString(recordKey);
      const relayKeyStr = relayKey != null ? relayKey.toString() : null;
      const mappedKey =
        relayKeyStr != null
          ? dataSourceKeyIndexMapRef.current.get(relayKeyStr)
          : undefined;
      // 渲染时的键和最新的键任一包含即视为在编辑：同一个批次里刚 startEditable 的行还没
      // 提交，只看渲染时的键会误走别名重试；只看最新的键，同批次重复取消同一行时又会误走
      // 别名重试而取消另一行
      const isInEditableSet = (editableKeys ?? []).some((item) =>
        isSameRecordKey(item, recordKey),
      )
        ? true
        : (latestEditableKeysRef.current ?? []).some((item) =>
            isSameRecordKey(item, recordKey),
          );

      // ① 当传入的 key 不在 editableKeys 内但能在 indexKey↔realKey 映射里找到对应项时，
      // 用映射后的 key 再试一次（避免 name 模式下用户传错维度的 key 导致取消失败）
      if (
        !isInEditableSet &&
        mappedKey != null &&
        needReTry &&
        props.tableName
      ) {
        return finishEdit(mappedKey, operation, false);
      }

      if (operation === 'cancel' && isInEditableSet) {
        // ② 调 onCancel（兼容外部 actionRef.cancel 调用）
        await tryRunOnCancel(recordKey);
      }

      // ③ 清 newLineRecordCache
      tryClearNewLineCache(recordKey);

      // Named forms own the saved values. Unnamed tables use a temporary
      // field store that must be cleared before the next edit.
      if (isInEditableSet && (operation === 'cancel' || !props.tableName)) {
        tryRestoreFormFields(recordKey);
      }

      if (
        operation === 'save' &&
        getSnapshot(recordKey) === preEditRowRef.current
      ) {
        preEditRowRef.current = null;
      }
      // ⑤ 最后清除编辑状态，触发表格重新渲染、输入框消失
      clearEditableState(recordKey);
      return true;
    },
  );

  const cancelEditable = useRefFunction((key: RecordKey, retry?: boolean) =>
    finishEdit(key, 'cancel', retry),
  );
  const finishSave = useRefFunction((key: RecordKey) =>
    finishEdit(key, 'save'),
  );
  return { cancelEditable, finishSave, resolveFormInstance };
}
