export const parsePercent = (value: unknown): number =>
  Number(typeof value === 'string' ? value.replace('%', '') : value);
