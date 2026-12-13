import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { AnyObject } from '../antdTypes';
import { useRefFunction } from '../hooks/useRefFunction';
import { recordKeyToString } from './keys';
import type { EditableArrayProps, EditSession } from './types';

export function useRowIndex<RecordType extends AnyObject>(
  {
    dataSource,
    getRowKey,
    childrenColumnName,
    tableName,
  }: EditableArrayProps<RecordType>,
  preEditRowRefs: EditSession<RecordType>['preEditRowRefs'],
) {
  // Business keys can be numeric strings identical to positional keys. Keep
  // their form paths separate from the legacy bidirectional alias map.
  const { aliases, paths } = useMemo(() => {
    const aliases = new Map<React.Key, React.Key>();
    const paths = new Map<string, number | React.Key[]>();
    const ancestors = new Set<RecordType[]>();
    const visit = (
      records: RecordType[],
      prefix: React.Key[] = [],
      parent?: string,
    ) => {
      if (ancestors.has(records)) return;
      ancestors.add(records);
      records?.forEach((record, index) => {
        const id = getRowKey(record, -1);
        const key = id?.toString();
        const position = parent == null ? String(index) : `${parent}_${index}`;
        if (id != null && key != null) {
          aliases.set(position, id);
          aliases.set(key, position);
          if (tableName && !paths.has(key))
            paths.set(key, prefix.length ? [...prefix, index] : index);
        }
        const children =
          childrenColumnName &&
          (record as Record<string, unknown>)?.[childrenColumnName];
        if (childrenColumnName && Array.isArray(children))
          visit(children, [...prefix, index, childrenColumnName], position);
      });
      ancestors.delete(records);
    };
    visit(dataSource);
    return { aliases, paths };
  }, [dataSource, getRowKey, childrenColumnName, tableName]);
  const dataSourceKeyIndexMapRef = useRef(aliases);
  useLayoutEffect(() => {
    dataSourceKeyIndexMapRef.current = aliases;
  }, [aliases]);
  useEffect(() => {
    if (!preEditRowRefs.current.size) return;
    // name 模式下操作列使用数组索引作为 recordKey，而新增行的快照
    // 最初按业务 rowKey 记录。为两种 key 建立同一份快照别名，否则
    // 取消新增行时无法识别 null 快照，会只退出编辑而不删除该行。
    aliases.forEach((mappedKey, key) => {
      const mappedKeyString = recordKeyToString(mappedKey)?.toString();
      const keyString = recordKeyToString(key)?.toString();
      if (
        mappedKeyString != null &&
        keyString != null &&
        preEditRowRefs.current.has(mappedKeyString) &&
        !preEditRowRefs.current.has(keyString)
      ) {
        preEditRowRefs.current.set(
          keyString,
          preEditRowRefs.current.get(mappedKeyString) ?? null,
        );
      }
    });
  }, [aliases, preEditRowRefs]);
  const defaultGetRealIndex = useRefFunction((record: RecordType) => {
    if (!tableName) return undefined;
    const key = getRowKey(record, -1);
    return key == null || key === -1 ? undefined : paths.get(key.toString());
  });
  return { aliases, dataSourceKeyIndexMapRef, defaultGetRealIndex };
}
