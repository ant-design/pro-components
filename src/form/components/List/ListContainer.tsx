import { PlusOutlined } from '@ant-design/icons';
import { FieldContext, ListContext } from '@rc-component/form';
import { omit } from '@rc-component/util';
import { Button, Form } from 'antd';
import type { FormListOperation } from 'antd/lib/form/FormList';
import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { useContext, useMemo, useRef, useState } from 'react';
import { ProProvider, useIntl } from '../../../provider';
import { nanoid, runFunction } from '../../../utils';
import { EditOrReadOnlyContext } from '../../BaseForm/EditOrReadOnlyContext';
import { useGridHelpers } from '../../helpers';
import type { ProFormListItemProps } from './ListItem';
import { ProFormListItem } from './ListItem';

/**
 * 用 guard 函数包装 action 方法：
 * - 有 guard 时先执行 guard，返回 true 才执行 action 并触发回调
 * - 无 guard 时直接执行 action 并触发回调
 * - guard 与回调拿到的都是当前列表的实际行数，不基于上一次渲染推算
 */
async function wrapWithGuard<TArgs extends unknown[]>(
  args: TArgs,
  guard:
    ((...params: [...TArgs, number]) => boolean | Promise<boolean>) | undefined,
  countRef: React.MutableRefObject<number>,
  doAction: (...args: TArgs) => unknown,
  getCount: () => number,
  afterCallback?: (...params: [...TArgs, number]) => void,
): Promise<unknown> {
  countRef.current = getCount();
  if (guard) {
    const success = await guard(...args, countRef.current);
    if (!success) return false;
  }
  const res = doAction(...args);
  countRef.current = getCount();
  afterCallback?.(...args, countRef.current);
  return res;
}

const ProFormListContainer: React.FC<ProFormListItemProps> = (props) => {
  const intl = useIntl();
  const {
    creatorButtonProps,
    prefixCls,
    children,
    creatorRecord,
    action,
    fields,
    actionGuard,
    guardedActionRef,
    max,
    fieldExtraRender,
    meta,
    containerClassName,
    containerStyle,
    onAfterAdd,
    onAfterRemove,
  } = props;
  const { hashId } = useContext(ProProvider);
  const fieldKeyMap = useRef(new Map<string, string>());
  const { getKey } = useContext(ListContext);
  const { getFieldValue, prefixName = [] } = useContext(FieldContext);
  const formInstance = Form.useFormInstance();
  const rowTokensRef = useRef<(string | number)[]>(
    fields.map((field) => field.key),
  );
  const nextRowTokenRef = useRef(0);
  const countRef = useRef(fields.length);
  countRef.current = fields.length;
  const [loading, setLoading] = useState(false);

  const uuidFields = useMemo(() => {
    return fields.map((field) => {
      if (!fieldKeyMap.current?.has(field.key.toString())) {
        fieldKeyMap.current?.set(field.key.toString(), nanoid());
      }
      const uuid = fieldKeyMap.current?.get(field.key.toString());
      return {
        ...field,
        uuid,
      };
    });
  }, [fields]);

  const wrapperAction = useMemo(() => {
    const wrapAction = { ...action };
    // 与 Form.List 一致：非数组值（如后端返回的空字符串）按空列表处理。
    const getListValue = (): unknown[] => {
      const value = getFieldValue(prefixName);
      return Array.isArray(value) ? value : [];
    };
    // falsy 值由 Form.List 自行按空列表处理；其余非数组值先写回为空数组，
    // 避免底层把字符串展开成单字符或抛出 TypeError。
    const normalizeListValue = () => {
      const value = getFieldValue(prefixName);
      if (value && !Array.isArray(value)) {
        formInstance.setFieldValue(prefixName, []);
      }
      return getListValue();
    };
    const getRowTokens = () => {
      const currentValues = getListValue();
      const previousTokens = rowTokensRef.current;
      rowTokensRef.current = currentValues.map(
        (_, index) =>
          previousTokens[index] ??
          getKey([...prefixName, index])[0] ??
          `pro-form-list-${nextRowTokenRef.current++}`,
      );
      return rowTokensRef.current;
    };
    const addRow: typeof action.add = (defaultValue, insertIndex) => {
      normalizeListValue();
      const tokens = getRowTokens();
      const token = `pro-form-list-${nextRowTokenRef.current++}`;
      const insertAt = insertIndex === undefined ? tokens.length : insertIndex;
      tokens.splice(insertAt, 0, token);
      action.add(defaultValue, insertIndex);
    };
    wrapAction.add = (...args) => {
      // 固定可选 insertIndex 的参数槽，确保末尾追加的 count 始终是第三参。
      const normalizedArgs: Parameters<FormListOperation['add']> = [
        args[0],
        args[1],
      ];
      return wrapWithGuard(
        normalizedArgs,
        actionGuard?.beforeAddRow,
        countRef,
        addRow,
        () => getListValue().length,
        onAfterAdd,
      );
    };
    wrapAction.move = (from, to) => {
      normalizeListValue();
      const tokens = getRowTokens();
      const result = action.move(from, to);
      if (
        from !== to &&
        from >= 0 &&
        to >= 0 &&
        from < tokens.length &&
        to < tokens.length
      ) {
        const [token] = tokens.splice(from, 1);
        tokens.splice(to, 0, token);
      }
      return result;
    };

    wrapAction.remove = async (index) => {
      let removeIndex = index;
      if (actionGuard?.beforeRemoveRow) {
        const indexes = Array.isArray(index) ? index : [index];
        const initialTokens = getRowTokens();
        countRef.current = initialTokens.length;
        const targetIndexes = [...new Set(indexes)].filter(
          (i) => Number.isInteger(i) && i >= 0 && i < initialTokens.length,
        );
        const targetTokens = new Set(
          targetIndexes.map((i) => initialTokens[i]),
        );
        if (!(await actionGuard.beforeRemoveRow(index, countRef.current))) {
          return false;
        }

        // 行身份独立于 key 和值引用，移动或补 key 后仍指向原确认行。
        const currentTokens = getRowTokens();
        const currentIndexes = currentTokens.flatMap((token, i) =>
          targetTokens.has(token) ? [i] : [],
        );
        if (!currentIndexes.length) return false;
        removeIndex = Array.isArray(index) ? currentIndexes : currentIndexes[0];
      }

      const removeIndexes = new Set(
        Array.isArray(removeIndex) ? removeIndex : [removeIndex],
      );
      normalizeListValue();
      const tokens = getRowTokens();
      const result = action.remove(removeIndex);
      rowTokensRef.current = tokens.filter((_, i) => !removeIndexes.has(i));
      countRef.current = getListValue().length;
      onAfterRemove?.(index, countRef.current);
      return result;
    };

    // 同步给外层 ProFormList 的 actionRef，保证 actionRef.add/remove
    // 与内置按钮走同一套 guard 与回调（#8939）
    if (guardedActionRef) {
      guardedActionRef.current = wrapAction;
    }

    // 同步给外层 ProFormList 的 actionRef，保证 actionRef.add/remove
    // 与内置按钮走同一套 guard 与回调（#8939）
    if (guardedActionRef) {
      guardedActionRef.current = wrapAction;
    }

    return wrapAction;
  }, [
    action,
    actionGuard?.beforeAddRow,
    actionGuard?.beforeRemoveRow,
    getKey,
    formInstance,
    getFieldValue,
    prefixName,
    onAfterAdd,
    onAfterRemove,
    uuidFields.length,
  ]);

  const creatorButton = useMemo(() => {
    if (creatorButtonProps === false || uuidFields.length === max) return null;
    const {
      position = 'bottom',
      creatorButtonText = intl.getMessage(
        'editableTable.action.add',
        '添加一行数据',
      ),
    } = creatorButtonProps || {};
    return (
      <Button
        className={clsx(`${prefixCls}-creator-button-${position}`, hashId)}
        type="dashed"
        loading={loading}
        block
        icon={<PlusOutlined />}
        {...omit(creatorButtonProps || {}, ['position', 'creatorButtonText'])}
        onClick={async () => {
          setLoading(true);
          // 如果不是从顶部开始添加，则插入的索引为当前行数
          let index = uuidFields.length;
          // 如果是顶部，加到第一个，如果不是，为空就是最后一个
          if (position === 'top') index = 0;
          await wrapperAction.add(runFunction(creatorRecord) ?? {}, index);
          setLoading(false);
        }}
      >
        {creatorButtonText}
      </Button>
    );
  }, [
    creatorButtonProps,
    uuidFields.length,
    max,
    intl,
    prefixCls,
    hashId,
    loading,
    wrapperAction,
    creatorRecord,
  ]);
  const readOnlyContext = useContext(EditOrReadOnlyContext);

  const { grid } = useGridHelpers();

  // grid 模式下多个列表项需要纵向堆叠为多个 flex 行容器（#9083）：
  // width:max-content 保持「无字段时收缩」，minWidth:100% 保持占满行宽
  const defaultStyle: CSSProperties = {
    width: 'max-content',
    maxWidth: '100%',
    minWidth: '100%',
    ...(grid
      ? {
          display: 'flex',
          flexDirection: 'column' as const,
          alignItems: 'stretch' as const,
        }
      : {}),
    ...containerStyle,
  };

  const itemList = useMemo(() => {
    return uuidFields.map((field, index) => {
      return (
        <ProFormListItem
          {...props}
          key={field.uuid}
          field={field}
          index={index}
          action={wrapperAction}
          count={uuidFields.length}
        >
          {children}
        </ProFormListItem>
      );
    });
  }, [children, props, uuidFields, wrapperAction]);

  if (readOnlyContext.mode === 'read' || props.readonly === true) {
    // readonly 下仍保留容器 div，containerClassName / containerStyle 不丢失（#8979）。
    // creator 按钮与 fieldExtraRender 属于编辑态交互，readonly 不渲染。
    return (
      <div style={defaultStyle} className={containerClassName}>
        {itemList}
      </div>
    );
  }

  return (
    <div style={defaultStyle} className={containerClassName}>
      {creatorButtonProps !== false &&
        creatorButtonProps?.position === 'top' &&
        creatorButton}
      {itemList}
      {fieldExtraRender && fieldExtraRender(wrapperAction, meta)}
      {creatorButtonProps !== false &&
        creatorButtonProps?.position !== 'top' &&
        creatorButton}
    </div>
  );
};

export { ProFormListContainer };
