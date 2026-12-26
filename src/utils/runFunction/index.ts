type RunResult<Value> = Value extends (...args: never[]) => infer Result
  ? Result
  : Value;

/** 如果是个方法执行一下它 */
export function runFunction<T extends unknown[], Value = unknown>(
  valueEnum: Value,
  ...rest: T
): RunResult<Value> {
  if (typeof valueEnum === 'function') {
    return valueEnum(...rest);
  }
  return valueEnum as RunResult<Value>;
}
