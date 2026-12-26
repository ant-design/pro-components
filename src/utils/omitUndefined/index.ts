type OmitUndefined<T> = {
  [P in keyof T]: NonNullable<T[P]>;
};

export const omitUndefined = <T extends object>(
  obj?: T,
): OmitUndefined<T> | undefined => {
  if (!obj) return undefined;
  const newObj: Partial<T> = {};
  (Object.keys(obj || {}) as (keyof T)[]).forEach((key) => {
    if (obj[key] !== undefined) {
      newObj[key] = obj[key];
    }
  });
  if (Object.keys(newObj as Record<string, unknown>).length < 1) {
    return undefined;
  }
  return newObj as OmitUndefined<T>;
};
