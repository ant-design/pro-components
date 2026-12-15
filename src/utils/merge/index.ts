/**
 * 只有字面量对象才逐层合并。Date、dayjs、Map、File 等实例被展开后会丢失原型，
 * 变成不可用的普通对象，所以这些值直接整体覆盖。
 */
const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  // 用「原型的原型为 null」判断，兼容 Object.create(null) 与跨 iframe 的对象
  return proto === null || Object.getPrototypeOf(proto) === null;
};

/**
 * 用于合并 n 个对象
 * @param  {unknown[]} ...rest
 * @returns T
 */
const merge = <T = Record<string, unknown>>(...rest: unknown[]): T => {
  const obj: Record<string, unknown> = {};
  for (const source of rest) {
    if (source == null) continue;
    for (const key of Object.keys(source)) {
      const next = (source as Record<string, unknown>)[key];
      const previous = obj[key];
      if (isPlainObject(previous) && (next === null || isPlainObject(next))) {
        obj[key] = { ...previous, ...next };
      } else {
        obj[key] = next;
      }
    }
  }
  return obj as T;
};

export { merge };
