import type React from 'react';
import type { NamePath } from '../antdTypes';
import type { RecordKey } from './types';
export const recordKeyToString = (rowKey: RecordKey): React.Key => {
  if (Array.isArray(rowKey)) return rowKey.join(',');
  return rowKey;
};

/**
 * 判断两个 RecordKey 是否语义相等（容忍 number/string 与数组顺序差异）。
 *
 * 设计动机：直接 `===` 对 RecordKey 不安全：
 *  - `1` !== `'1'`（number/string 混用场景常见）
 *  - 数组永远是引用相等，例如 `['a'] !== ['a']`
 *
 * 实现：先用 recordKeyToString 拍平为标量，再做 `String(...)` 字符串比较，
 * 双侧都为 null/undefined 时返回 true 视作"未指定 key"匹配。
 */
export const isSameRecordKey = (
  a: RecordKey | null | undefined,
  b: RecordKey | null | undefined,
): boolean => {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return String(recordKeyToString(a)) === String(recordKeyToString(b));
};

/**
 * Normalize antd Form `NamePath` segments.
 *
 * - Preserve `0` (number) and other falsy-but-valid segments
 * - Flatten nested arrays (e.g. `name={['a','b']}`)
 * - Convert number segments to string to align with `buildNamePath` behavior
 */
export const normalizeNamePath = (
  ...segments: (NamePath | RecordKey | undefined)[]
): (string | number)[] => {
  return segments
    .flat(1)
    .filter((key) => key !== undefined && key !== null)
    .map((key) => String(key));
};
