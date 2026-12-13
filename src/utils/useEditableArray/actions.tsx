import { LoadingOutlined } from '@ant-design/icons';
import { composeRef, get, set } from '@rc-component/util';
import { Form, Popconfirm } from 'antd';
import React, {
  createRef,
  forwardRef,
  useContext,
  useImperativeHandle,
  useState,
} from 'react';
import { ProFormContext } from '../components/ProFormContext';
import { useRefFunction } from '../hooks/useRefFunction';
import { merge } from '../merge';
import { normalizeNamePath, recordKeyToString } from './keys';
import type {
  ActionRenderConfig,
  NewLineConfig,
  RowEditableConfig,
} from './types';
/**
 * 保存按钮的dom
 *
 * @param ActionRenderConfig
 */
export function SaveEditableAction<T>(
  {
    recordKey,
    onSave,
    row,
    children,
    newLineConfig,
    editorType,
    tableName,
  }: ActionRenderConfig<T> & {
    row: T & { index?: number };
    children: React.ReactNode;
  },
  ref: React.Ref<SaveEditableActionRef<T>>,
) {
  const context = useContext(ProFormContext);
  const form = Form.useFormInstance();
  const [loading, setLoading] = useState(false);
  const save = useRefFunction(async () => {
    try {
      const isMapEditor = editorType === 'Map';
      // 为了兼容类型为 array 的 dataIndex,当 recordKey 是一个数组时，用于获取表单值的 key 只取第一项，
      // 从表单中获取回来之后，再根据 namepath 获取具体的某个字段并设置
      const namePath = normalizeNamePath(
        tableName,
        Array.isArray(recordKey) ? recordKey[0] : recordKey,
      ) as string[];
      setLoading(true);
      try {
        await form.validateFields(namePath, {
          recursive: true,
        });
      } catch (error) {
        setLoading(false);
        // 重新抛出验证错误，让表单显示错误信息
        // validateFields 抛出错误时，表单会自动设置错误状态并显示错误
        // 错误对象包含 errorFields，表单会根据这些字段显示错误
        // 确保错误被正确传播，这样表单可以正确显示验证错误
        throw error;
      }

      const fields = (() => {
        // `getFieldFormatValue` will unwrap object results (by returning the first value),
        // which breaks editable row save when `namePath` points to a row object.
        // Prefer `getFieldFormatValueObject` and then pick the row by `namePath`.
        const formattedObject = context?.getFieldFormatValueObject?.(namePath);
        const formattedRow =
          formattedObject != null ? get(formattedObject, namePath) : null;
        return formattedRow ?? form.getFieldValue(namePath);
      })();
      // 处理 dataIndex 为数组的情况
      if (Array.isArray(recordKey) && recordKey.length > 1) {
        // 获取 namepath
        const [, ...recordKeyPath] = recordKey;
        // 将目标值获取出来并设置到 fields 当中
        const curValue = get(fields, recordKeyPath as string[]);
        set(fields, recordKeyPath as (number | string)[], curValue);
      }
      const data = isMapEditor ? set({}, namePath, fields) : fields;

      // 获取数据并保存
      const res = await onSave?.(
        recordKey,
        // 如果是 map 模式，fields 就是一个值，所以需要set 到对象中
        // 数据模式 fields 是一个对象，所以不需要
        merge({}, row, data),
        row,
        newLineConfig,
      );
      setLoading(false);
      return res;
    } catch (error) {
      setLoading(false);
      throw error;
    }
  });

  // 保存数据
  useImperativeHandle(
    ref,
    () => ({
      save,
    }),
    [save],
  );

  return (
    <a
      key="save"
      role="button"
      tabIndex={loading ? -1 : 0}
      aria-disabled={loading}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        if (!loading && !event.repeat) event.currentTarget.click();
      }}
      onClick={async (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (loading) return;
        try {
          await save();
        } catch {
          // 验证错误会被 form.validateFields 抛出，这里不需要处理
          // 错误会被表单自动显示
        }
      }}
    >
      {loading ? (
        <LoadingOutlined
          style={{
            marginInlineEnd: 8,
          }}
        />
      ) : null}
      {children || '保存'}
    </a>
  );
}
export type SaveEditableActionRef<T = unknown> = {
  /**
   * 直接触发保存动作
   *
   * @throws 如果校验失败，会抛出异常
   *  */
  save: () =>
    ReturnType<NonNullable<RowEditableConfig<T>['onSave']>> | Promise<void>;
};

/**
 * 删除按钮 dom
 *
 * @param ActionRenderConfig
 */
export const DeleteEditableAction = <T,>({
  recordKey,
  onDelete,
  preEditRowRef,
  preEditRowRefs,
  row,
  children,
  deletePopconfirmMessage,
}: ActionRenderConfig<T> & { row: T & { index?: number } }) => {
  const [loading, setLoading] = useState(false);

  const onConfirm = useRefFunction(async () => {
    try {
      setLoading(true);
      const res = await onDelete?.(recordKey, row);
      setLoading(false);
      // 如果返回 false，阻止删除操作
      if (res === false) {
        return false;
      }
      return res;
    } catch {
      setLoading(false);

      return null;
    } finally {
      const recordKeyStr = recordKeyToString(recordKey)?.toString();
      if (recordKeyStr != null) {
        preEditRowRefs?.current?.delete(recordKeyStr);
      }
      if (preEditRowRef) preEditRowRef.current = null;
    }
  });
  return children !== false ? (
    <Popconfirm
      key="delete"
      title={deletePopconfirmMessage || '确定要删除这条记录吗？'}
      onConfirm={onConfirm}
    >
      <a>
        {loading ? (
          <LoadingOutlined
            style={{
              marginInlineEnd: 8,
            }}
          />
        ) : null}
        {children || '删除'}
      </a>
    </Popconfirm>
  ) : null;
};

const CancelEditableAction = <T,>(
  props: ActionRenderConfig<T> & { row: T & { index?: number } },
) => {
  const {
    recordKey,
    tableName,
    rowNamePath,
    newLineConfig,
    editorType,
    onCancel,
    cancelEditable,
    row,
    cancelText,
    preEditRowRef,
    preEditRowRefs,
  } = props;
  const context = useContext(ProFormContext);
  const form = Form.useFormInstance();
  return (
    <a
      key="cancel"
      onClick={async (e) => {
        e.stopPropagation();
        e.preventDefault();
        const isMapEditor = editorType === 'Map';
        const recordKeyStr = recordKeyToString(recordKey)?.toString();
        const namePath = normalizeNamePath(
          tableName,
          rowNamePath ?? recordKey,
        ) as string[];
        const fields = (() => {
          const formattedObject =
            context?.getFieldFormatValueObject?.(namePath);
          const formattedRow =
            formattedObject != null ? get(formattedObject, namePath) : null;
          return formattedRow ?? form?.getFieldValue(namePath);
        })();
        const record = isMapEditor ? set({}, namePath, fields) : fields;

        // 在清理编辑态前，先捕获“编辑前快照”（多行编辑时必须按 key 取值）
        const cachedPreEditRow =
          recordKeyStr != null
            ? preEditRowRefs?.current?.get(recordKeyStr)
            : undefined;

        const isNewLineKeyMatch = (() => {
          const newLineKey = newLineConfig?.options?.recordKey;
          if (newLineKey == null || recordKey == null) return false;
          const newLineKeyStr = recordKeyToString(newLineKey)?.toString();
          const currentKeyStr = recordKeyToString(recordKey)?.toString();
          if (newLineKeyStr == null || currentKeyStr == null) return false;
          return newLineKeyStr === currentKeyStr;
        })();

        const res = await onCancel?.(recordKey, record, row, newLineConfig);
        await cancelEditable(recordKey);
        /** 重置为默认值，不然编辑的行会丢掉 */
        const restoreRow = cachedPreEditRow ?? preEditRowRef?.current ?? row;
        const shouldDeleteNewRow =
          cachedPreEditRow === null ||
          (cachedPreEditRow === undefined &&
            preEditRowRef?.current === null &&
            isNewLineKeyMatch);

        if (shouldDeleteNewRow) {
          // 如果不存在历史值，说明是新的行，干掉他
          await props.onDelete?.(recordKey, row);
        } else if (restoreRow != null && form) {
          form.setFieldsValue(set({}, namePath, restoreRow));
        }

        if (recordKeyStr != null) {
          preEditRowRefs?.current?.delete(recordKeyStr);
        }
        if (preEditRowRef) preEditRowRef.current = null;

        return res;
      }}
    >
      {cancelText || '取消'}
    </a>
  );
};

// Keep a stable component type across renders so saving a row does not
// remount its button (and lose loading state) when the parent rerenders.
const ForwardSaveAction = forwardRef(SaveEditableAction) as <T>(
  props: Parameters<typeof SaveEditableAction<T>>[0] &
    React.RefAttributes<SaveEditableActionRef<T>>,
) => React.ReactElement;

export function defaultActionRender<T>(
  row: T & { index?: number },
  config: ActionRenderConfig<T, NewLineConfig<T>>,
  onSaveRef?: React.RefCallback<SaveEditableActionRef<T>>,
) {
  const { recordKey, newLineConfig, saveText, deleteText } = config;
  const saveRef = createRef<SaveEditableActionRef<T>>();

  return {
    save: (
      <ForwardSaveAction<T>
        key={'save' + recordKey}
        {...config}
        row={row}
        ref={onSaveRef ? composeRef(saveRef, onSaveRef) : saveRef}
      >
        {saveText}
      </ForwardSaveAction>
    ),
    saveRef,
    delete:
      newLineConfig?.options.recordKey !== recordKey ? (
        <DeleteEditableAction key={'delete' + recordKey} {...config} row={row}>
          {deleteText}
        </DeleteEditableAction>
      ) : undefined,
    cancel: (
      <CancelEditableAction key={'cancel' + recordKey} {...config} row={row} />
    ),
  };
}
