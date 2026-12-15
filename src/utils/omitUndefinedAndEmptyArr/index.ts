export const omitUndefinedAndEmptyArr = <T extends object>(obj?: T): T => {
  if (!obj) return {} as T;
  const newObj: Partial<T> = {};
  (Object.keys(obj || {}) as (keyof T)[]).forEach((key) => {
    if (Array.isArray(obj[key]) && obj[key]?.length === 0) {
      return;
    }
    if (obj[key] === undefined) {
      return;
    }
    newObj[key] = obj[key];
  });
  return newObj as T;
};
