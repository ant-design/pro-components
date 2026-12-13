import { PlusOutlined } from '@ant-design/icons';
import type { TableProps } from 'antd';
import { Button } from 'antd';
import React, { useContext, useMemo } from 'react';
import type { ParamsType } from '../../../provider';
import { useIntl } from '../../../provider';
import type { ActionType, ProTableProps } from '../../typing';
import { resolveTableViewDefaultDom } from '../../utils';
import type { EditableProTableProps, RecordCreatorProps } from './types';
type CreatorButtonResult<T> = {
  creatorButtonDom: React.ReactNode | false;
  buttonRenderProps:
    | ReturnType<typeof createTopButtonProps>
    | ReturnType<typeof createBottomButtonProps<T>>
    | Record<string, never>;
};

export const EditableTableActionContext = React.createContext<
  | {
      actionRef: React.MutableRefObject<ActionType | undefined>;
      /** #8174 供 RecordCreator 点击时惰性求值 record(index, dataSource) 使用 */
      dataSource?: readonly unknown[];
    }
  | undefined
>(undefined);

/** 可编辑表格的按钮 */
export function RecordCreator<T = Record<string, unknown>>(
  props: RecordCreatorProps<T> & { children: React.JSX.Element },
): React.JSX.Element {
  const { children, record, position, newRecordType, parentKey } = props;
  const context = useContext(EditableTableActionContext);

  return React.cloneElement(children, {
    ...children.props,
    onClick: async (e: React.MouseEvent<HTMLElement>) => {
      // 如果返回了false，接触掉默认行为
      const isOk = await children.props.onClick?.(e);
      if (isOk === false) return;

      const actionRef = context?.actionRef;
      if (actionRef?.current) {
        // #8174 record/parentKey 为函数时延迟到点击时才求值：
        // 旧实现在 render 阶段就调用了 record()，按钮挂载即预生成一行数据，
        // 且每次点击拿到的都是上一次 render 的旧值
        const dataSource = context?.dataSource ?? [];
        const nextRecord =
          typeof record === 'function'
            ? (record as (index: number, dataSource: T[]) => T)(
                dataSource.length,
                dataSource as T[],
              )
            : record;
        const nextParentKey =
          typeof parentKey === 'function'
            ? (parentKey as (index: number, dataSource: T[]) => React.Key)(
                dataSource.length,
                dataSource as T[],
              )
            : parentKey;
        actionRef.current.addEditRecord(nextRecord ?? {}, {
          position,
          newRecordType,
          parentKey: nextParentKey as React.Key,
        });
      }
    },
  });
}

/**
 * 检查是否应该显示创建按钮
 */
function shouldShowCreatorButton<T>(
  maxLength: number | undefined,
  valueLength: number,
  recordCreatorProps: EditableProTableProps<
    T,
    ParamsType
  >['recordCreatorProps'],
): boolean {
  if (typeof maxLength === 'number' && maxLength <= valueLength) {
    return false;
  }
  return recordCreatorProps !== false;
}

/**
 * 创建按钮 DOM
 */
function createButtonDom<DataType>(
  recordCreatorProps: Exclude<
    EditableProTableProps<DataType, ParamsType>['recordCreatorProps'],
    false | undefined
  >,
  value: readonly DataType[] | undefined,
  intl: ReturnType<typeof useIntl>,
): React.ReactNode {
  const {
    record,
    position,
    creatorButtonText,
    newRecordType,
    parentKey,
    style,
    ...restButtonProps
  } = recordCreatorProps;

  return (
    <RecordCreator<DataType>
      record={record}
      position={position}
      parentKey={parentKey}
      newRecordType={newRecordType}
    >
      <Button
        type="dashed"
        style={{
          display: 'block',
          margin: '10px 0',
          width: '100%',
          ...style,
        }}
        icon={<PlusOutlined />}
        {...restButtonProps}
      >
        {creatorButtonText ||
          intl.getMessage('editableTable.action.add', '添加一行数据')}
      </Button>
    </RecordCreator>
  );
}

/**
 * 创建顶部按钮的渲染属性
 */
function createTopButtonProps(
  creatorButtonDom: React.ReactNode,
  columnsLength: number | undefined,
) {
  return {
    components: {
      header: {
        wrapper: ({
          className,
          children,
        }: {
          className: string;
          children: React.ReactNode;
        }) => (
          <thead className={className}>
            {children}
            <tr>
              <td
                colSpan={columnsLength || 1}
                style={{ padding: 0, border: 'none' }}
              >
                {creatorButtonDom}
              </td>
            </tr>
          </thead>
        ),
      },
    },
  };
}

/**
 * 创建底部按钮的渲染属性
 */
function createBottomButtonProps<T>(
  creatorButtonDom: React.ReactNode,
  tableViewRender: ProTableProps<T, ParamsType>['tableViewRender'],
) {
  return {
    tableViewRender: (
      _: TableProps<T>,
      dom: JSX.Element | (() => JSX.Element),
    ) => (
      <>
        {tableViewRender?.(_, dom) ?? resolveTableViewDefaultDom(dom)}
        {creatorButtonDom}
      </>
    ),
  };
}

export function useCreatorButton<DataType>({
  recordCreatorProps,
  maxLength,
  value,
  intl,
  isTop,
  columnsLength,
  tableViewRender,
}: {
  recordCreatorProps: EditableProTableProps<
    DataType,
    ParamsType
  >['recordCreatorProps'];
  maxLength: EditableProTableProps<DataType, ParamsType>['maxLength'];
  value: readonly DataType[] | undefined;
  intl: ReturnType<typeof useIntl>;
  isTop: boolean;
  columnsLength: number | undefined;
  tableViewRender: ProTableProps<DataType, ParamsType>['tableViewRender'];
}): CreatorButtonResult<DataType> {
  const creatorButtonDom = useMemo(() => {
    if (
      !shouldShowCreatorButton(
        maxLength,
        value?.length ?? 0,
        recordCreatorProps,
      )
    ) {
      return false;
    }

    if (!recordCreatorProps) {
      return false;
    }

    return createButtonDom(recordCreatorProps, value, intl);
  }, [maxLength, recordCreatorProps, value?.length, intl]);

  const buttonRenderProps = useMemo(() => {
    if (!creatorButtonDom) {
      return {};
    }

    return isTop
      ? createTopButtonProps(creatorButtonDom, columnsLength)
      : createBottomButtonProps(creatorButtonDom, tableViewRender);
  }, [columnsLength, creatorButtonDom, isTop, tableViewRender]);

  return { creatorButtonDom, buttonRenderProps };
}
