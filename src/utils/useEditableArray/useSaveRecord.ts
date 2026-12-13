import React, { useEffect, useRef } from 'react';
import { useRefFunction } from '../hooks/useRefFunction';
import { merge } from '../merge';
import { type SaveEditableActionRef } from './actions';
import { isSameRecordKey, recordKeyToString } from './keys';
import { editableRowByKey } from './rows';
import type {
  CancelEdit,
  EditableArrayProps,
  EditSession,
  NewLineConfig,
  RecordKey,
} from './types';

export function useSaveRecord<RecordType>(
  props: EditableArrayProps<RecordType>,
  {
    dataSourceKeyIndexMapRef,
    newLineRecordRef,
    preEditRowRefs,
    editableKeys,
    cancelEditable,
    normalizeRowDateValues,
  }: EditSession<RecordType> & {
    cancelEditable: CancelEdit;
    normalizeRowDateValues: (row: RecordType) => RecordType;
  },
) {
  const saveRefsMap = useRef<
    Map<React.Key, React.RefObject<SaveEditableActionRef<RecordType>>>
  >(new Map<React.Key, React.RefObject<SaveEditableActionRef<RecordType>>>());

  useEffect(() => {
    // saveRefsMap 的 key 在 tableName 模式下写入的是 mappedKey（indexKey）而非 realKey
    // （见下方 `actionRender` 内 `dataSourceKeyIndexMapRef.current.get(...) || ...`），
    // 而 editableKeys 里存的是 realKey ── 直接拿 editableKeys 反查会导致 tableName 模式
    // 下永远命中不了，缓存只增不减，最终泄漏。
    // 修复：把 editableKeys 双向展开（自身 + 映射后的 indexKey），都视为「仍在编辑」。
    const aliveKeysSet = new Set<string>();
    (editableKeys ?? []).forEach((key) => {
      const keyStr = key?.toString();
      if (keyStr == null) return;
      aliveKeysSet.add(keyStr);
      const mapped = dataSourceKeyIndexMapRef.current.get(keyStr);
      if (mapped != null) aliveKeysSet.add(mapped.toString());
    });
    saveRefsMap.current.forEach((_ref, key) => {
      if (!aliveKeysSet.has(key?.toString())) {
        saveRefsMap.current.delete(key);
      }
    });
  }, [editableKeys]);

  /**
   * 获取保存引用
   */
  const getSaveRef = useRefFunction((recordKey: RecordKey) => {
    const relayKey = recordKeyToString(recordKey);
    return (
      saveRefsMap.current.get(relayKey) ||
      saveRefsMap.current.get(relayKey.toString())
    );
  });

  /**
   * 保存编辑行
   *
   * 设计：仅作为 `SaveEditableAction.save` 的外部触发入口。所有副作用
   *  （setDataSource / cancelEditable / 清 saveRefsMap）都由 `actionSaveRef`
   *  → `cancelEditable` 链路统一处理，这里**绝不再额外调 clearEditableState**，
   *  否则 `setEditableRowKeys` 会被触发两次。
   */
  const saveEditable = useRefFunction(
    async (recordKey: RecordKey, needReTry?: boolean): Promise<boolean> => {
      const relayKey = recordKeyToString(recordKey);
      const relayKeyStr = relayKey.toString();
      const mappedKey = dataSourceKeyIndexMapRef.current.get(relayKeyStr);

      const isInEditableSet = (editableKeys ?? []).some((key) =>
        isSameRecordKey(key, recordKey),
      );

      if (
        !isInEditableSet &&
        mappedKey &&
        (needReTry ?? true) &&
        props.tableName
      ) {
        return saveEditable(mappedKey, false);
      }

      const saveRef = getSaveRef(recordKey);
      if (!saveRef?.current) {
        return false;
      }

      await saveRef.current.save();
      return true;
    },
  );

  const actionSaveRef = useRefFunction(
    async (
      recordKey: RecordKey,
      editRow: RecordType & {
        index?: number;
      },
      originRow: RecordType & {
        index?: number;
      },
      newLine?: NewLineConfig<RecordType>,
    ) => {
      const res = await props?.onSave?.(recordKey, editRow, originRow, newLine);

      // 如果 onSave 返回 false，阻止保存：不更新 dataSource，不触发 onChange
      if (res === false) {
        return res;
      }

      const { options } = newLine || newLineRecordRef.current || {};
      // 用 isSameRecordKey 替代 ===：RecordKey 可能是 number/string/array，直接 === 在
      // number↔string 混用或数组场景下永远 false，会导致新增行被错误地走"更新"分支而非"插入"分支
      const isNewLine =
        options?.parentKey == null &&
        isSameRecordKey(options?.recordKey, recordKey);

      if (isNewLine) {
        // 新增行：editRow 仅包含用户在 form 中填过的字段，必须 merge 上 originRow
        // （= recordCreatorProps.record 中设的默认值），否则那些没参与编辑的字段会丢失。
        // 与 SaveEditableAction.save 内部 `merge({}, row, data)` 语义保持一致。
        const mergedRow = normalizeRowDateValues(
          merge<RecordType & { index?: number }>({}, originRow, editRow),
        );
        if (options?.position === 'top') {
          props.setDataSource([mergedRow, ...props.dataSource]);
        } else {
          props.setDataSource([...props.dataSource, mergedRow]);
        }
      } else {
        const actionProps = {
          data: props.dataSource,
          getRowKey: props.getRowKey,
          row: normalizeRowDateValues(
            options
              ? {
                  ...editRow,
                  map_row_parentKey: recordKeyToString(
                    options?.parentKey ?? '',
                  )?.toString(),
                }
              : editRow,
          ),
          key: recordKey,
          childrenColumnName: props.childrenColumnName || 'children',
        };
        props.setDataSource(
          editableRowByKey(
            actionProps,
            options?.position === 'top' ? 'top' : 'update',
          ),
        );
      }

      // 保存时解除编辑模式，统一在这里调用一次
      await cancelEditable(recordKey);
      const recordKeyStr = recordKeyToString(recordKey)?.toString();
      if (recordKeyStr) {
        preEditRowRefs.current.delete(recordKeyStr);
      }
      return res;
    },
  );

  return { saveRefsMap, saveEditable, actionSaveRef };
}
