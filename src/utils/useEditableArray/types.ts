import type { FormInstance, FormProps } from 'antd';
import type React from 'react';
import type { CommonFormProps } from '../../form/BaseForm/BaseForm';
import type { GetRowKey, NamePath } from '../antdTypes';
import type { conversionMomentValue } from '../conversionMomentValue';
export type RowEditableType = 'single' | 'multiple';

export type RecordKey = React.Key | React.Key[];

export type AddLineOptions = {
  position?: 'top' | 'bottom';
  recordKey?: RecordKey;
  newRecordType?: 'dataSource' | 'cache';
  /** 要增加到哪个节点下，一般用于多重嵌套表格 */
  parentKey?: RecordKey;
};

export type NewLineConfig<T> = {
  defaultValue?: T;
  options: AddLineOptions;
};

export type ActionRenderFunction<T> = (
  row: T,
  config: ActionRenderConfig<T, NewLineConfig<T>>,
  defaultDoms: {
    save: React.ReactNode;
    delete: React.ReactNode;
    cancel: React.ReactNode;
  },
) => React.ReactNode[];

export type RowEditableConfig<DataType> = {
  /** @name 控制可编辑表格的 From的设置 */
  formProps?: Omit<FormProps<Record<string, unknown>>, 'onFinish' | 'onReset'> &
    Pick<CommonFormProps, 'formRef' | 'onReset'> & {
      onInit?: (values: Record<string, unknown>, form: FormInstance) => void;
    };
  /** @name 控制可编辑表格的 form */
  form?: FormInstance;
  /**
   * @type single | multiple
   * @name 编辑的类型，支持单选和多选
   */
  type?: RowEditableType;
  /**
   * @name 正在编辑的行或单元格
   * 支持行级 key（如 `['1']`）与 cell 级复合键 `${rowKey}:${dataIndex}`（如 `['1:name']`）混用；
   * cell 级键只激活对应单元格的编辑态，option 列的保存/取消按钮仅在行级激活时渲染
   */
  editableKeys?: React.Key[];
  /** 正在编辑的列修改的时候 */
  onChange?: (
    editableKeys: React.Key[],
    editableRows: DataType[] | DataType,
  ) => void;
  /** 正在编辑的列修改的时候 */
  onValuesChange?: (
    record: DataType | undefined,
    dataSource: DataType[],
  ) => void;
  /** @name 自定义编辑的操作 */
  actionRender?: ActionRenderFunction<DataType>;
  /** 行保存的时候 */
  onSave?: (
    /** 行 id，一般是唯一id */
    key: RecordKey,
    /** 当前修改的行的值，只有 form 在内的会被设置 */
    record: DataType & { index?: number },
    /** 原始值，可以用于判断是否修改 */
    originRow: DataType & { index?: number },
    /** 新建一行的配置，一般无用 */
    newLineConfig?: NewLineConfig<DataType>,
  ) => Promise<unknown>;

  /** 行取消的时候 */
  onCancel?: (
    /** 行 id，一般是唯一id */
    key: RecordKey,
    /** 当前修改的行的值，只有 form 在内的会被设置 */
    record: DataType & { index?: number },
    /** 原始值，可以用于判断是否修改 */
    originRow: DataType & { index?: number },
    /** 新建一行的配置，一般无用 */
    newLineConfig?: NewLineConfig<DataType>,
  ) => Promise<unknown>;
  /** 行删除的时候 */
  onDelete?: (
    key: RecordKey,
    row: DataType & { index?: number },
  ) => Promise<unknown>;
  /** 删除行时的确认消息 */
  deletePopconfirmMessage?: React.ReactNode;
  /** 只能编辑一行的的提示 */
  onlyOneLineEditorAlertMessage?: React.ReactNode;
  /** 同时只能新增一行的提示 */
  onlyAddOneLineAlertMessage?: React.ReactNode;
  /** Table 上设置的name，用于拼接name来获取数据 */
  tableName?: NamePath;
  /** 保存一行的文字 */
  saveText?: React.ReactNode;
  /** 取消编辑一行的文字 */
  cancelText?: React.ReactNode;
  /** 删除一行的文字 */
  deleteText?: React.ReactNode;
  /**
   * 解决分页带来的 FormItem namePath 使用错误的 index 作为路径
   * @link https://github.com/ant-design/pro-components/issues/7790
   */
  getRealIndex?: (record: DataType) => number | React.Key[];
  /**
   * 与 ProTable `dateFormatter` 一致；合并到 dataSource 时把行内的 dayjs / 反序列化 dayjs 转为 string 或 number
   */
  dateFormatter?: Parameters<typeof conversionMomentValue>[1];
};
export type ActionTypeText<T> = {
  deleteText?: React.ReactNode;
  cancelText?: React.ReactNode;
  saveText?: React.ReactNode;
  editorType?: 'Array' | 'Map';
  addEditRecord?: (row: T, options?: AddLineOptions) => boolean;
};

export type ActionRenderConfig<T, LineConfig = NewLineConfig<T>> = {
  editableKeys?: RowEditableConfig<T>['editableKeys'];
  recordKey: RecordKey;
  preEditRowRef: React.MutableRefObject<T | null>;
  /**
   * 多行编辑场景下，按 recordKey 缓存每一行进入编辑前的快照（允许为 null，用于标记“新建行”）
   * 用于避免 preEditRowRef（单引用）在多行编辑时被覆盖导致取消误删/误还原的问题
   */
  preEditRowRefs?: React.MutableRefObject<Map<string, T | null>>;
  index?: number;
  /** name 模式下该行在表单数组中的完整路径（含嵌套 children 段） */
  rowNamePath?: React.Key | React.Key[];
  cancelEditable: (key: RecordKey) => void;
  onSave: RowEditableConfig<T>['onSave'];
  onCancel: RowEditableConfig<T>['onCancel'];
  onDelete?: RowEditableConfig<T>['onDelete'];
  deletePopconfirmMessage: RowEditableConfig<T>['deletePopconfirmMessage'];
  setEditableRowKeys: (value: React.Key[]) => void;
  newLineConfig?: LineConfig;
  tableName?: NamePath;

  children?: React.ReactNode;
} & ActionTypeText<T>;

export type EditableArrayProps<T> = RowEditableConfig<T> & {
  getRowKey: GetRowKey<T>;
  dataSource: T[];
  childrenColumnName?: string;
  setDataSource: (dataSource: T[]) => void;
};

export type EditSession<T> = {
  /**
   * 最新的 dataSource。`onSave` / `onDelete` 是异步的，等待期间其他行可能已经保存或删除，
   * 所以 await 之后必须读这里，不能读调用时闭包里的 `props.dataSource`。
   */
  dataSourceRef: React.MutableRefObject<T[]>;
  setDataSource: (dataSource: T[]) => void;
  editableKeys?: React.Key[];
  /** 最新的编辑键：同一个批次里前面的调用只写入了这里，还没提交 */
  latestEditableKeysRef: React.MutableRefObject<React.Key[] | undefined>;
  preEditRowRefs: React.MutableRefObject<Map<string, T | null>>;
  newLineRecordRef: React.MutableRefObject<NewLineConfig<T> | undefined>;
  dataSourceKeyIndexMapRef: React.MutableRefObject<Map<React.Key, React.Key>>;
};
export type CancelEdit = (key: RecordKey, retry?: boolean) => Promise<boolean>;
