import type { AnyObject } from 'antd/lib/_util/type';
import type { GetRowKey } from 'antd/lib/table/interface';
import { type Key, useMemo } from 'react';

const useLazyKVMap = <RecordType extends AnyObject = AnyObject>(
  data: readonly RecordType[],
  childrenColumnName: string,
  getRowKey: GetRowKey<RecordType>,
) => {
  // Scope the lazy index to this data snapshot. An old callback cannot
  // overwrite the current page's index during a concurrent render.
  const getRecordByKey = useMemo(() => {
    let index: Map<Key, RecordType> | undefined;
    return (key: Key): RecordType | undefined => {
      if (!index) {
        const rows = new Map<Key, RecordType>();
        const pending = [data];
        const seen = new Set(pending);
        for (const records of pending) {
          records.forEach((record, position) => {
            const rowKey = getRowKey(record, position);
            // Positional keys restart in subtrees. Prefer top-level rows.
            if (records === data || !rows.has(rowKey)) rows.set(rowKey, record);
            const children = record?.[childrenColumnName];
            if (
              Array.isArray(children) &&
              children.length &&
              !seen.has(children)
            ) {
              seen.add(children);
              pending.push(children);
            }
          });
        }
        index = rows;
      }
      return index.get(key);
    };
  }, [data, childrenColumnName, getRowKey]);

  return [getRecordByKey] as const;
};

export default useLazyKVMap;
