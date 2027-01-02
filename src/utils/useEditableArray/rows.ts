import { isEqual } from '@rc-component/util';
import type React from 'react';
import type { GetRowKey } from '../antdTypes';
import { isSameRecordKey, recordKeyToString } from './keys';
import type { EditableArrayProps, RecordKey } from './types';

type Entry<T> = T & {
  map_row_key: string;
  map_row_parentKey?: React.Key;
  isNewRecord?: boolean;
};
/**
 * 扁平化记录树结构为 Map
 */
function flattenRecordsToMap<RecordType>(
  records: RecordType[],
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
  parentKey?: React.Key,
  parentIndex?: number,
): Map<string, Entry<RecordType>> {
  const kvMap = new Map<string, Entry<RecordType>>();
  // #8893 name 模式（或 rowKey 缺失）下 getRowKey 会退化为 index，父与子的 key 可能
  // 完全相同（如顶层第 0 行与其第 0 个子行都是 '0'）。旧实现直接互相覆盖：
  //  - 先子后父 → 父覆盖子，rebuild 丢整棵 children；
  //  - 先父后子 → 子覆盖父，rebuild 的父子挂接产生自引用（children 里包含自己）→ 深递归爆栈。
  // 这里先用递归方式为冲突的 key 追加父 key 后缀，保证 map 中每个槽位唯一，
  // 且 map_row_key / map_row_parentKey 全程指向去重后的 key，rebuild 才能正确重建树。
  const fillRecords = (
    list: RecordType[],
    parentSlotKey: string | undefined,
    parentIndexInner: number | undefined,
  ) => {
    list.forEach((record, index) => {
      // 历史实现：用 `parentIndex * 10 + index` 把"全局扁平后的位置"传给 getRowKey 的第二参数，
      // 用于嵌套树场景下当 rowKey 退化到 index 时仍尽量保持唯一性。
      // 这种拼法在「兄弟节点超过 9 个」时会哈希冲突（如父1的第10个孩子和父2的第0个孙都是 20），
      // 但 editor-table 等测试已经依赖了这种 index 的具体值（重建 dataSource 时反查 map），
      // 直接改成 `index` 会让保存编辑后丢行（`saveEditable should save and quit editing` 测试）。
      // → 暂保留原实现，待用 path 字符串替代上层 map 的 key 维度后再彻底重构。
      const eachIndex = (parentIndexInner || 0) * 10 + index;
      const rawKey = getRowKey(record, eachIndex).toString();
      const recordKey = kvMap.has(rawKey)
        ? `${rawKey}#${parentSlotKey ?? 'top'}`
        : rawKey;

      const newRecord = {
        ...record,
        map_row_key: recordKey,
        map_row_parentKey: parentSlotKey,
      };
      delete (newRecord as Record<string, unknown>)[childrenColumnName];
      if (parentSlotKey === undefined) {
        delete newRecord.map_row_parentKey;
      }
      kvMap.set(recordKey, newRecord);

      const hasChildren =
        record && typeof record === 'object' && childrenColumnName in record;

      if (hasChildren) {
        const children =
          (record as Record<string, RecordType[]>)[childrenColumnName] || [];
        fillRecords(children, recordKey, eachIndex);
      }
    });
  };

  fillRecords(records, parentKey?.toString(), parentIndex);

  return kvMap;
}

/**
 * 按业务 rowKey（getRowKey(record, -1) 的返回值）在树中定位父记录，
 * 并返回该记录在 flattenRecordsToMap 里的 map key。
 *
 * #8893 name 模式下 flatten 的 key 是数组 index，而用户传入的 parentKey 是
 * 业务 id，两者对不上会导致 rebuildTreeStructure 把 children 全部丢弃；
 * 本方法以与 flatten 完全一致的 eachIndex 计算路径，保证 key 匹配。
 * 找不到时返回 undefined（调用方回退为原始 parentKey，保持旧行为）。
 */
export function resolveFlattenParentKey<RecordType>(
  records: RecordType[],
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
  parentKey: React.Key,
): string | undefined {
  const usedKeys = new Set<string>();
  const walk = (
    list: RecordType[],
    parentSlotKey?: string,
    parentIndex?: number,
  ): string | undefined => {
    for (let index = 0; index < list.length; index++) {
      const record = list[index];
      const eachIndex = (parentIndex || 0) * 10 + index;
      const rawKey = getRowKey(record, eachIndex).toString();
      const slotKey = usedKeys.has(rawKey)
        ? `${rawKey}#${parentSlotKey ?? 'top'}`
        : rawKey;
      usedKeys.add(slotKey);
      if (String(getRowKey(record, -1)) === String(parentKey)) {
        return slotKey;
      }
      const children =
        record &&
        typeof record === 'object' &&
        (record as Record<string, RecordType[]>)[childrenColumnName];
      if (Array.isArray(children)) {
        const found = walk(children, slotKey, eachIndex);
        if (found !== undefined) return found;
      }
    }
    return undefined;
  };
  return walk(records);
}

/**
 * 数据里以 `rowKey` 为业务 key 的行数。
 */
function countRowsByKey<RecordType>(
  data: RecordType[],
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
  rowKey: React.Key,
): number {
  const target = String(rowKey);
  let count = 0;
  const walk = (list: RecordType[]) => {
    for (const record of list) {
      if (String(getRowKey(record, -1)) === target) count += 1;
      const children = (record as Record<string, unknown> | undefined)?.[
        childrenColumnName
      ];
      if (Array.isArray(children)) walk(children as RecordType[]);
    }
  };
  walk(data);
  return count;
}

/**
 * `getRowKey(row, -1)` 返回的值能否代表这一行。
 *
 * 从下标派生的 rowKey（`(_, index) => index`、`String(index)`、`` `row-${index}`` ……）不看记录
 * 本身，问到业务 key 时对每一行都返回同一个值（-1、"-1" 之类），按它定位只会匹配到第一行。
 * 单行表里这个值只出现一次，所以不能只靠计数：给 getRowKey 一个空记录，返回值不变就说明它
 * 不依赖记录。再看这个值是否被多行共用。
 */
function isStableRowKey<RecordType>(
  row: RecordType,
  data: RecordType[],
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
  rowKey: React.Key | undefined,
): boolean {
  if (rowKey == null || rowKey === -1 || rowKey === '-1') return false;
  // 用一个任何字段都读得出独特值的假记录试探：依赖记录的 rowKey 会读出与真实记录不同的值
  // （带常量兜底的 `row => row.id ?? 0` 也是如此，所以不能拿空记录去试）；
  // 从下标派生的 rowKey 只看下标，对任何记录都返回同一个值
  const probe = new Proxy(
    {},
    {
      get: (_target, property) => `__probe__${String(property)}`,
    },
  ) as RecordType;
  let ignoresRecord = false;
  try {
    ignoresRecord = String(getRowKey(probe, -1)) === String(rowKey);
  } catch {
    // 读了记录上不存在的字段：这个 key 依赖记录
  }
  if (ignoresRecord) return false;
  return countRowsByKey(data, getRowKey, childrenColumnName, rowKey) <= 1;
}

/**
 * 跟踪一行在异步等待前后的 key。
 *
 * name 模式下 key 是数组下标，等待 `onSave` / `onDelete` 期间删除其他行会让下标错位，
 * 直接使用调用时的 key 会改到别的行。返回的函数按业务 rowKey 重新定位该行，
 * 行已经不存在、或者没有业务 key 而无法确认位置上还是同一行时，返回 undefined。
 */
export function trackRowKey<RecordType>(
  dataSourceRef: React.MutableRefObject<RecordType[]>,
  getRowKey: GetRowKey<RecordType>,
  childrenColumnName: string,
  row: RecordType,
  recordKey: RecordKey,
): () => RecordKey | undefined {
  const rowKey = getRowKey(row, -1);
  const originalKey = String(recordKeyToString(recordKey));
  // 没有可用的业务 key（没有、从下标派生、或被多行共用）：都按没有业务 key 处理
  const keyless = !isStableRowKey(
    row,
    dataSourceRef.current,
    getRowKey,
    childrenColumnName,
    rowKey,
  );
  if (keyless) {
    // 没有业务 key 的行只能按位置写。等待期间数据变了，就无法确认这个位置上还是不是
    // 同一行：请求前后各取一次这个位置上的行（同一套归一化）完整比较，对不上就返回
    // undefined，调用方不写最新数据——宁可这次不落地，也不能写到别的行上
    const dataAtRequest = dataSourceRef.current;
    // 两边都走同一套归一化，只比较行自身的字段
    const rowAt = (data: RecordType[], key: string) => {
      const entry = flattenRecordsToMap(
        data,
        getRowKey,
        childrenColumnName,
      ).get(key);
      if (!entry) return undefined;
      const fields = { ...entry } as Record<string, unknown>;
      delete fields.map_row_key;
      delete fields.map_row_parentKey;
      delete fields.isNewRecord;
      return fields;
    };
    return () => {
      if (dataSourceRef.current === dataAtRequest) return recordKey;
      const before = rowAt(dataAtRequest, originalKey);
      const after = rowAt(dataSourceRef.current, originalKey);
      return before !== undefined && isEqual(before, after)
        ? recordKey
        : undefined;
    };
  }
  const locate = () =>
    resolveFlattenParentKey(
      dataSourceRef.current,
      getRowKey,
      childrenColumnName,
      rowKey,
    );
  // 有业务 key 但还不在 dataSource 中（新增行）：key 是稳定的，沿用
  if (locate() !== originalKey) return () => recordKey;
  return () => {
    const currentKey = locate();
    // 位置没变时返回原来的 key，保留 number 类型
    return currentKey === originalKey ? recordKey : currentKey;
  };
}

/**
 * 释放一行在请求结束后不再需要的编辑前快照。
 *
 * `preEditRowRefs` 以字符串 key 存快照，name 模式下位置 key 与业务 key 共用一个命名空间：
 * 等待期间其他行增删后，这一行现在的位置 key 可能恰好是别的行的业务 key，它原来的位置
 * key 也可能已经属于别的行。所以位置没变时才按请求前的 key 删；位置变了就只碰能确认属于
 * 这一行的条目：
 *  - 新增行的快照是 null 标记，无法按值识别，只在它自己的键下删——业务 key、请求前的位置、
 *    现在的位置。别的未保存的新行不会挂在这些键下。
 *  - 其余条目按值识别：值确实是这一行的编辑前数据才删。
 * `getRowKey(row, -1)` 返回 -1 与返回 null 一样表示没有业务 key（同 defaultGetRealIndex），
 * 这类行之间无法按值区分，只按位置清理。
 */
export function releaseRowSnapshot<RecordType>(
  preEditRowRefs: Map<string, RecordType | null>,
  {
    getRowKey,
    tableName,
    data,
    childrenColumnName,
  }: Pick<EditableArrayProps<RecordType>, 'getRowKey' | 'tableName'> & {
    data: RecordType[];
    childrenColumnName: string;
  },
  {
    row,
    requestKey,
    currentKey,
  }: {
    row: RecordType;
    requestKey: RecordKey;
    currentKey: RecordKey | undefined;
  },
) {
  const requestKeyStr = recordKeyToString(requestKey)?.toString();
  if (requestKeyStr != null && isSameRecordKey(currentKey, requestKey)) {
    preEditRowRefs.delete(requestKeyStr);
  }
  // 只有 name 模式的快照会以位置别名存在
  if (!tableName) return;
  const rowKey = getRowKey(row, -1);
  // 按值识别快照同样只在业务 key 可用时成立
  const rowKeyStr = isStableRowKey(
    row,
    data,
    getRowKey,
    childrenColumnName,
    rowKey,
  )
    ? String(rowKey)
    : undefined;
  const currentKeyStr =
    currentKey === undefined
      ? undefined
      : recordKeyToString(currentKey)?.toString();
  const ownKeys = [rowKeyStr, currentKeyStr];
  // 行还在时这次保存或删除会写入数据，别名表随之重建，被旧标记占住的位置会补回真正的新行标记
  if (currentKey !== undefined) ownKeys.push(requestKeyStr);
  for (const key of ownKeys) {
    if (key != null && preEditRowRefs.get(key) === null) {
      preEditRowRefs.delete(key);
    }
  }
  // 没有可用业务 key 的行无法按值区分
  if (rowKeyStr == null) return;
  preEditRowRefs.forEach((snapshot, key) => {
    if (snapshot != null && isSameRecordKey(getRowKey(snapshot, -1), rowKey)) {
      preEditRowRefs.delete(key);
    }
  });
}

// Newly inserted rows can carry a subtree that was never in the flat map.
function cleanInsertedRows(rows: object[], childKey: string): object[] {
  return rows.map((row) => {
    const next: Record<string, unknown> = { ...row };
    delete next.map_row_key;
    delete next.map_row_parentKey;
    delete next.isNewRecord;
    const children = next[childKey];
    if (Array.isArray(children))
      next[childKey] = cleanInsertedRows(children, childKey);
    return next;
  });
}

// Register each row once. Child arrays are shared with their parent, so even
// wide trees need no sibling scans or second pass to strip bookkeeping keys.
function rebuildTreeStructure<T>(
  map: Map<string, Entry<T>>,
  childrenColumnName: string,
  action: 'update' | 'top' | 'delete',
): T[] {
  const children = new Map<string, T[]>();
  const roots: T[] = [];
  for (const entry of map.values()) {
    const parent = entry.map_row_parentKey;
    if (parent != null && !children.has(String(parent))) {
      children.set(String(parent), []);
    }
  }
  for (const {
    map_row_key,
    map_row_parentKey,
    isNewRecord,
    ...fields
  } of map.values()) {
    const inserted = (fields as Record<string, unknown>)[childrenColumnName];
    const nested =
      children.get(map_row_key) ??
      (Array.isArray(inserted)
        ? cleanInsertedRows(inserted, childrenColumnName)
        : undefined);
    const row = (
      nested ? { ...fields, [childrenColumnName]: nested } : fields
    ) as T;
    if (map_row_parentKey == null) roots.push(row);
    else {
      const siblings = children.get(String(map_row_parentKey))!;
      if (isNewRecord && action === 'top') siblings.unshift(row);
      else siblings.push(row);
    }
  }
  return roots;
}

function applyEdit<T>(map: Map<string, Entry<T>>, key: string, row: T) {
  const existing = map.get(key);
  map.set(
    key,
    existing
      ? { ...existing, ...row }
      : { ...row, map_row_key: key, isNewRecord: true },
  );
}

// Reuse the index for ordinary field changes. A new subtree can introduce
// keys that subsequent edits in this batch need to resolve.
export function updateEditableRows<T>(
  data: T[],
  getRowKey: GetRowKey<T>,
  childrenColumnName: string,
  edits: ReadonlyMap<string, T>,
) {
  if (!edits.size) return data;
  let map = flattenRecordsToMap(data, getRowKey, childrenColumnName);
  for (const [key, row] of edits) {
    applyEdit(map, key, row);
    if (Array.isArray((row as Record<string, unknown>)?.[childrenColumnName])) {
      map = flattenRecordsToMap(
        rebuildTreeStructure(map, childrenColumnName, 'update'),
        getRowKey,
        childrenColumnName,
      );
    }
  }
  return rebuildTreeStructure(map, childrenColumnName, 'update');
}

export function editableRowByKey<RecordType>(
  keyProps: {
    data: RecordType[];
    childrenColumnName: string;
    getRowKey: GetRowKey<RecordType>;
    key: RecordKey;
    row: RecordType;
  },
  action: 'update' | 'top' | 'delete',
) {
  const { getRowKey, row, data, childrenColumnName = 'children' } = keyProps;
  const key = recordKeyToString(keyProps.key)?.toString();

  const kvMap = flattenRecordsToMap(data, getRowKey, childrenColumnName);

  if (action === 'delete') {
    kvMap.delete(key);
  } else {
    applyEdit(kvMap, key, row);
  }
  return rebuildTreeStructure(kvMap, childrenColumnName, action);
}
