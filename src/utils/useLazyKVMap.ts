import type { AnyObject } from 'antd/lib/_util/type';
import type { GetRowKey } from 'antd/lib/table/interface';
import React, { useCallback, useRef } from 'react';

type LazyMapCache<RecordType> = {
  data?: readonly RecordType[];
  childrenColumnName?: string;
  kvMap?: Map<React.Key, RecordType>;
  getRowKey?: GetRowKey<RecordType>;
};

const useLazyKVMap = <RecordType extends AnyObject = AnyObject>(
  data: readonly RecordType[],
  childrenColumnName: string,
  getRowKey: GetRowKey<RecordType>,
) => {
  const mapCacheRef = useRef<LazyMapCache<RecordType>>({});

  const getRecordByKey = useCallback(
    (key: React.Key): RecordType | undefined => {
      function dig(
        records: readonly RecordType[],
        kv: Map<React.Key, RecordType>,
      ) {
        records.forEach((record, index) => {
          const rowKey = getRowKey(record, index);
          // Positional keys restart in each subtree. Keep the root row when
          // its first child has the same key in a named editable table.
          if (records === data || !kv.has(rowKey)) kv.set(rowKey, record);

          if (
            record &&
            typeof record === 'object' &&
            childrenColumnName in record
          ) {
            dig((record[childrenColumnName] || []) as RecordType[], kv);
          }
        });
      }
      if (
        !mapCacheRef.current ||
        mapCacheRef.current.data !== data ||
        mapCacheRef.current.childrenColumnName !== childrenColumnName ||
        mapCacheRef.current.getRowKey !== getRowKey
      ) {
        const kvMap = new Map<React.Key, RecordType>();
        dig(data, kvMap);

        mapCacheRef.current = {
          data,
          childrenColumnName,
          kvMap,
          getRowKey,
        };
      }

      return mapCacheRef.current.kvMap?.get(key);
    },
    [childrenColumnName, data, getRowKey],
  );

  return [getRecordByKey] as const;
};

export default useLazyKVMap;
