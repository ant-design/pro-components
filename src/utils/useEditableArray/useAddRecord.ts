import { warning as rcWarning } from '@rc-component/util';
import { message } from 'antd';
import type React from 'react';
import { useIntl } from '../../provider/useIntl';
import { useRefFunction } from '../hooks/useRefFunction';
import { recordKeyToString } from './keys';
import { editableRowByKey, resolveFlattenParentKey } from './rows';
import type {
  AddLineOptions,
  EditableArrayProps,
  EditSession,
  NewLineConfig,
  RecordKey,
} from './types';
const { noteOnce } = rcWarning;

/**
 * 显示警告信息
 * @param messageStr
 */
const warning = (messageStr: React.ReactNode) => {
  return message.warning(messageStr);
};

export function useAddRecord<RecordType>(
  props: EditableArrayProps<RecordType>,
  {
    dataSourceRef,
    setDataSource,
    dataSourceKeyIndexMapRef,
    newLineRecordRef,
    preEditRowRefs,
    latestEditableKeysRef,
    validateCanStartEdit,
    setEditableRowKeys,
    setNewLineRecordCache,
  }: EditSession<RecordType> & {
    validateCanStartEdit: () => boolean;
    setEditableRowKeys: (keys: React.Key[]) => void;
    setNewLineRecordCache: (config: NewLineConfig<RecordType>) => void;
  },
) {
  const intl = useIntl();
  /**
   * 验证是否可以新增记录
   */
  const validateCanAddRecord = useRefFunction(
    (options?: AddLineOptions): boolean => {
      if (
        options?.parentKey != null &&
        !dataSourceKeyIndexMapRef.current.has(
          recordKeyToString(options?.parentKey).toString(),
        )
      ) {
        console.warn("can't find record by key", options?.parentKey);
        return false;
      }

      if (
        newLineRecordRef.current &&
        props.onlyAddOneLineAlertMessage !== false
      ) {
        warning(
          props.onlyAddOneLineAlertMessage ||
            intl.getMessage('editableTable.onlyAddOneLine', '只能新增一行'),
        );
        return false;
      }

      if (!validateCanStartEdit()) {
        return false;
      }

      return true;
    },
  );

  /**
   * 验证记录 key 是否有效
   */
  const validateRecordKey = useRefFunction((recordKey: React.Key): void => {
    if (recordKey == null && recordKey !== 0 && recordKey !== '') {
      noteOnce(
        false,
        '请设置 recordCreatorProps.record 并返回一个唯一的key  \n  https://procomponents.ant.design/components/editable-table#editable-%E6%96%B0%E5%BB%BA%E8%A1%8C',
      );
      throw new Error('请设置 recordCreatorProps.record 并返回一个唯一的key');
    }
  });

  /**
   * 增加新的行
   */
  const addEditRecord = useRefFunction(
    (row: RecordType, options?: AddLineOptions) => {
      if (!validateCanAddRecord(options)) {
        return false;
      }

      const recordKey = props.getRowKey(row, -1);
      validateRecordKey(recordKey);
      const recordKeyStr = recordKeyToString(recordKey)?.toString();
      if (recordKeyStr != null) {
        // 新建行：用 null 作为快照标记，避免多行编辑取消时误删其他行
        preEditRowRefs.current.set(recordKeyStr, null);
      }

      // 按最新的编辑键去重和追加：同一个批次里前一次新增写入的键还没提交
      const latestKeys = latestEditableKeysRef.current ?? [];
      const isAlreadyEditable = latestKeys.some(
        (key) => key === recordKey || key?.toString() === recordKey?.toString(),
      );

      if (!isAlreadyEditable) {
        setEditableRowKeys([...latestKeys, recordKey]);
      }

      // 处理 parentKey：如果是函数，调用它
      const parentKeyValue =
        typeof options?.parentKey === 'function'
          ? (options.parentKey as () => RecordKey)()
          : options?.parentKey;

      const isDataSourceMode =
        options?.newRecordType === 'dataSource' ||
        (props.tableName && options?.newRecordType !== 'cache');
      if (isDataSourceMode) {
        /**
         * #8893 parentKey 是业务 rowKey（如 id），而 flattenRecordsToMap 在
         * name 模式（或 rowKey 缺失回退 index）下父记录的 map key 是 index，
         * 两者不一致会让 rebuildTreeStructure 匹配不到父节点、丢掉全部 children。
         * 这里用与 flatten 一致的路径把 parentKey 换算成父记录的 map key。
         */
        const flattenParentKey =
          parentKeyValue !== undefined &&
          parentKeyValue !== null &&
          // 与保存、删除一样读最新的数据：同一个 tick 里前面的写入可能还没提交
          dataSourceRef.current.length
            ? resolveFlattenParentKey(
                dataSourceRef.current,
                props.getRowKey,
                props.childrenColumnName || 'children',
                parentKeyValue as React.Key,
              )
            : undefined;
        const actionProps = {
          data: dataSourceRef.current,
          getRowKey: props.getRowKey,
          row: {
            ...row,
            map_row_parentKey:
              parentKeyValue != null
                ? (flattenParentKey ??
                  recordKeyToString(parentKeyValue)?.toString())
                : undefined,
          },
          key: recordKey,
          childrenColumnName: props.childrenColumnName || 'children',
        };
        setDataSource(
          editableRowByKey(
            actionProps,
            options?.position === 'top' ? 'top' : 'update',
          ),
        );
      } else {
        setNewLineRecordCache({
          defaultValue: row,
          options: {
            ...options,
            parentKey: parentKeyValue,
            recordKey,
          },
        });
      }
      return true;
    },
  );

  return addEditRecord;
}
