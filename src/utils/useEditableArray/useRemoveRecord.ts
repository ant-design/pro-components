import type { FormInstance } from 'antd';
import { useRefFunction } from '../hooks/useRefFunction';
import { normalizeNamePath } from './keys';
import { editableRowByKey, releaseRowSnapshot, trackRowKey } from './rows';
import type {
  CancelEdit,
  EditableArrayProps,
  EditSession,
  RecordKey,
} from './types';

export function useRemoveRecord<RecordType>(
  props: EditableArrayProps<RecordType>,
  cancelEditable: CancelEdit,
  resolveFormInstance: () => FormInstance | undefined,
  {
    dataSourceRef,
    setDataSource,
    preEditRowRefs,
  }: Pick<
    EditSession<RecordType>,
    'dataSourceRef' | 'setDataSource' | 'preEditRowRefs'
  >,
) {
  return useRefFunction(
    async (
      recordKey: RecordKey,
      editRow: RecordType & {
        index?: number;
      },
    ) => {
      const childrenColumnName = props.childrenColumnName || 'children';
      const getCurrentKey = trackRowKey(
        dataSourceRef,
        props.getRowKey,
        childrenColumnName,
        editRow,
        recordKey,
      );
      const res = await props?.onDelete?.(recordKey, editRow);
      // 如果 onDelete 返回 false，阻止删除操作
      if (res === false) {
        return false;
      }
      // 编辑状态用的 key 在请求前确定。name 模式下重定位后的位置键可能与其他行的
      // 业务 key 相同，传给 cancelEditable 会取消另一行的编辑；位置键只用于删除数据
      // 和清理表单路径。
      // 不传递 false时，重新form.setFieldsValue同一份静态数据，会导致该行始终处于不可编辑状态
      await cancelEditable(recordKey, false);
      const currentKey = getCurrentKey();
      // name 模式下 cancelEditable 会先恢复编辑前的快照。删除行时必须再清掉
      // 对应的表单路径，否则后续新增相同 key 的行会继承已删除行的旧值。
      if (props.tableName && currentKey !== undefined) {
        const form = resolveFormInstance();
        const namePath = normalizeNamePath(props.tableName, currentKey);
        form?.setFieldValue(namePath, undefined);
      }
      setDataSource(
        currentKey === undefined
          ? dataSourceRef.current
          : editableRowByKey(
              {
                data: dataSourceRef.current,
                getRowKey: props.getRowKey,
                row: editRow,
                key: currentKey,
                childrenColumnName,
              },
              'delete',
            ),
      );
      releaseRowSnapshot(
        preEditRowRefs.current,
        {
          getRowKey: props.getRowKey,
          tableName: props.tableName,
          data: dataSourceRef.current,
          childrenColumnName,
        },
        { row: editRow, requestKey: recordKey, currentKey },
      );

      return res;
    },
  );
}
