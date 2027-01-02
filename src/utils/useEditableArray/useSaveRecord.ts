import React, { useRef } from 'react';
import { useRefFunction } from '../hooks/useRefFunction';
import { merge } from '../merge';
import { type SaveEditableActionRef } from './actions';
import { isSameRecordKey, recordKeyToString } from './keys';
import { editableRowByKey, releaseRowSnapshot, trackRowKey } from './rows';
import type {
  EditableArrayProps,
  EditSession,
  NewLineConfig,
  RecordKey,
} from './types';

export function useSaveRecord<RecordType>(
  props: EditableArrayProps<RecordType>,
  {
    dataSourceRef,
    setDataSource,
    dataSourceKeyIndexMapRef,
    newLineRecordRef,
    preEditRowRefs,
    editableKeys,
    finishSave,
    normalizeRowDateValues,
  }: EditSession<RecordType> & {
    finishSave: (key: RecordKey) => Promise<boolean>;
    normalizeRowDateValues: (row: RecordType) => RecordType;
  },
) {
  const saveRefsMap = useRef(
    new Map<React.Key, SaveEditableActionRef<RecordType>>(),
  );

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
   *  （setDataSource / finishSave / 清 saveRefsMap）都由 `actionSaveRef`
   *  → `finishSave` 链路统一处理，这里**绝不再额外调 clearEditableState**，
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
        mappedKey != null &&
        (needReTry ?? true) &&
        props.tableName
      ) {
        return saveEditable(mappedKey, false);
      }

      const saveRef = getSaveRef(recordKey);
      if (!saveRef) {
        return false;
      }

      await saveRef.save();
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
      const childrenColumnName = props.childrenColumnName || 'children';
      // 正在新增一行时也可以保存其他行，只有保存的就是新增行时才能使用它的 options，
      // 否则被保存的行会挂到不存在的父节点下，从 dataSource 中丢失。
      // name 模式下 recordKey 是数组下标，所以用业务 rowKey 比较；
      // isSameRecordKey 可以容忍 number/string 混用
      const newLineOptions = (newLine || newLineRecordRef.current)?.options;
      const options = isSameRecordKey(
        newLineOptions?.recordKey,
        props.getRowKey(originRow, -1),
      )
        ? newLineOptions
        : undefined;
      // 新增行的身份是确定的：它还不在 dataSource 里，无法也不需要按内容重新定位，
      // 直接以新增配置里的 key 写入。其他行才需要在请求后重新定位
      const getCurrentKey =
        options != null
          ? () => options.recordKey ?? recordKey
          : trackRowKey(
              dataSourceRef,
              props.getRowKey,
              childrenColumnName,
              originRow,
              recordKey,
            );
      // 编辑状态用的 key 在请求前确定：name 模式下等待期间下标和别名表都可能变化
      const isEditing = (key?: RecordKey) =>
        (editableKeys ?? []).some((item) => isSameRecordKey(item, key));
      const aliasKey = props.tableName
        ? dataSourceKeyIndexMapRef.current.get(
            String(recordKeyToString(recordKey)),
          )
        : undefined;
      const sessionKey =
        aliasKey != null && !isEditing(recordKey) && isEditing(aliasKey)
          ? aliasKey
          : recordKey;
      const res = await props?.onSave?.(recordKey, editRow, originRow, newLine);

      // 如果 onSave 返回 false，阻止保存：不更新 dataSource，不触发 onChange
      if (res === false) {
        return res;
      }

      const currentKey = getCurrentKey();
      const isNewLine = options != null && options.parentKey == null;

      if (isNewLine) {
        // 新增行：editRow 仅包含用户在 form 中填过的字段，必须 merge 上 originRow
        // （= recordCreatorProps.record 中设的默认值），否则那些没参与编辑的字段会丢失。
        // 与 SaveEditableAction.save 内部 `merge({}, row, data)` 语义保持一致。
        const mergedRow = normalizeRowDateValues(
          merge<RecordType & { index?: number }>({}, originRow, editRow),
        );
        if (options?.position === 'top') {
          setDataSource([mergedRow, ...dataSourceRef.current]);
        } else {
          setDataSource([...dataSourceRef.current, mergedRow]);
        }
      } else if (currentKey !== undefined) {
        // 这一行编辑前有子节点时，不带走编辑行上的子节点：等待期间子行可能已经被删除，
        // 而最新数据里这一行没有子节点时，rebuildTreeStructure 会回退到这里的 children。
        // 编辑前没有子节点的行，编辑过程中新产生的子节点要原样写回
        const editFields = { ...editRow } as RecordType &
          Record<string, unknown>;
        const originChildren = (originRow as Record<string, unknown>)[
          childrenColumnName
        ];
        if (Array.isArray(originChildren) && originChildren.length > 0) {
          delete editFields[childrenColumnName];
        }
        const actionProps = {
          data: dataSourceRef.current,
          getRowKey: props.getRowKey,
          row: normalizeRowDateValues(
            options
              ? {
                  ...editRow,
                  map_row_parentKey: recordKeyToString(
                    options.parentKey!,
                  ).toString(),
                }
              : editFields,
          ),
          key: currentKey,
          childrenColumnName,
        };
        setDataSource(
          editableRowByKey(
            actionProps,
            options?.position === 'top' ? 'top' : 'update',
          ),
        );
      }

      // 保存时解除编辑模式，统一在这里调用一次
      // 新增行的缓存和快照都以业务 key 存储，不能用 name 模式的数组下标清理
      await finishSave(options?.recordKey ?? sessionKey);
      releaseRowSnapshot(
        preEditRowRefs.current,
        {
          getRowKey: props.getRowKey,
          tableName: props.tableName,
          data: dataSourceRef.current,
          childrenColumnName,
        },
        {
          row: originRow,
          requestKey: options?.recordKey ?? recordKey,
          currentKey: options?.recordKey ?? currentKey,
        },
      );
      return res;
    },
  );

  return { saveRefsMap, saveEditable, actionSaveRef };
}
