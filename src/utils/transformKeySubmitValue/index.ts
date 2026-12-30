import { get } from '@rc-component/util';
import set from 'es-toolkit/compat/set';
import { cloneDeep } from 'es-toolkit/object';
import { isNil, isPlainObject } from 'es-toolkit/predicate';
import React from 'react';
import type { SearchTransformKeyFn } from '../typing';

export type DataFormatMapValue =
  | SearchTransformKeyFn
  | undefined
  | null
  | DataFormatMapType
  | readonly DataFormatMapValue[];

export interface DataFormatMapType {
  [key: string]: DataFormatMapValue;
}

/**
 * 判断一个值是否为普通对象（可以被遍历的对象）
 * 暂时还不支持 Set 和 Map 结构
 *
 * @param itemValue - 要检查的值
 * @returns 如果是普通对象返回 true，否则返回 false
 */
export function isPlainObj(itemValue: unknown): boolean {
  // Null 也要处理，不然 omit 空值会失效
  if (itemValue === null) return true;

  // React elements are plain objects too, but must not be traversed
  return isPlainObject(itemValue) && !React.isValidElement(itemValue);
}

/**
 * 将点号路径字符串转换为路径数组
 * 例如: 'users.0.name' => ['users', 0, 'name']
 *
 * @param dotPath - 点号分隔的路径字符串
 * @returns 路径数组，数字会被转换为数字类型
 */
function parseDotPath(dotPath: string): (string | number)[] {
  return dotPath.split('.').map((segment) => {
    // 如果是纯数字，转换为数字类型用于数组索引
    return /^\d+$/.test(segment) ? parseInt(segment, 10) : segment;
  });
}

/**
 * 过滤掉空值的转换配置
 *
 * @param dataFormatMapRaw - 原始转换配置
 * @returns 过滤后的转换配置
 */
function filterNilTransforms(
  dataFormatMapRaw: Record<string, DataFormatMapValue>,
): Record<string, SearchTransformKeyFn> {
  const filtered: Record<string, SearchTransformKeyFn> = {};

  for (const key in dataFormatMapRaw) {
    const value = dataFormatMapRaw[key];
    if (!isNil(value)) {
      filtered[key] = value as SearchTransformKeyFn;
    }
  }

  return filtered;
}

/**
 * 将转换配置分为点号路径格式和传统嵌套对象格式
 *
 * @param dataFormatMapRaw - 原始转换配置
 * @returns 包含两种格式转换配置的对象
 */
function separateTransformFormats(
  dataFormatMapRaw: Record<string, DataFormatMapValue>,
): {
  dotPathTransforms: Record<string, SearchTransformKeyFn>;
  objectTransforms: Record<string, unknown>;
} {
  const dotPathTransforms: Record<string, SearchTransformKeyFn> = {};
  const objectTransforms: Record<string, unknown> = {};

  for (const key in dataFormatMapRaw) {
    const value = dataFormatMapRaw[key];
    if (isNil(value)) continue;

    if (key.includes('.')) {
      dotPathTransforms[key] = value as SearchTransformKeyFn;
    } else {
      objectTransforms[key] = value;
    }
  }

  return { dotPathTransforms, objectTransforms };
}

/**
 * 处理点号路径格式的转换
 * 例如: 'users.0.name' => 转换 users[0].name 的值
 *
 * @param result - 要转换的数据对象
 * @param dotPathTransforms - 点号路径转换配置
 * @param transformNil - when false, transform is not called for null / undefined values (#9802)
 */
function processDotPathTransforms(
  result: Record<string, unknown>,
  dotPathTransforms: Record<string, SearchTransformKeyFn>,
  transformNil: boolean,
): void {
  // 用 Object.keys 替代 for...in：
  //  - for...in 会遍历到原型链上的 enumerable 属性（虽然这里上游已经过滤过，但守门更稳）
  //  - Object.keys 在 ES2015+ 明确按「先整数升序、再字符串插入序」遍历，多个 transform
  //    路径相互覆盖时（如 'a.b' 和 'a.c' 都返回对象 merge 到 a）顺序更可预期
  for (const dotPath of Object.keys(dotPathTransforms)) {
    const transform = dotPathTransforms[dotPath];
    if (typeof transform !== 'function') continue;

    // 将点号路径转换为数组路径
    const pathArray = parseDotPath(dotPath);

    // 获取要转换的值
    const currentValue = get(result, pathArray);
    if (currentValue === undefined) continue;
    if (!transformNil && isNil(currentValue)) continue;

    // 执行转换
    const transformed = transform(currentValue, pathArray.map(String), result);

    if (
      typeof transformed === 'object' &&
      transformed !== null &&
      !Array.isArray(transformed)
    ) {
      // 如果返回对象，需要按父节点形状分别处理：
      // - 父节点是数组（如 `'list.0' -> v => ({X: 'A'})`）：旧实现走 `delete list[0]`
      //   + `Object.assign(list, {X:'A'})`，会把 list 变成 `[<empty>, ..., X:'A']`，
      //   即在数组上加 string key、留下空 slot，破坏数组形状。改为直接把返回对象整体
      //   赋值到该索引位置（`list[0] = {X:'A'}`）。
      // - 父节点是对象（如 `'users.0.name' -> v => ({displayName:v})`，此时 parent 是
      //   `users[0]` 这个对象元素）：保持现有协议 —— 删原 key + 合并新对象到该父对象。
      //   这是测试 `transforms array values` 锁定的行为。
      const parentPath = pathArray.slice(0, -1);
      const parentObj =
        parentPath.length > 0 ? get(result, parentPath) : result;
      const lastKey = pathArray[pathArray.length - 1];

      if (Array.isArray(parentObj)) {
        // 父节点是数组：直接整体替换该索引位置的值
        parentObj[lastKey as number] = transformed;
      } else if (parentObj && typeof parentObj === 'object') {
        // 父节点是对象：保持原协议（删旧 key + 合并新对象）
        delete parentObj[lastKey];
        Object.assign(parentObj, transformed);
      }
    } else {
      // 如果返回原始值，直接替换。
      // 用兼容 Lodash 语义的 set 替代手写的 setIn 循环：
      //  - 旧实现 `if (current[key] === undefined)` 漏判 null / false 等假值，
      //    遇到 `{ user: null }` + 路径 `'user.profile.name'` 会在 `null['profile']` 抛 TypeError；
      //  - 旧实现 `typeof nextKey === 'number' ? [] : {}` 决定容器类型也是凭路径推断，
      //    存在与点号路径段类型不一致时建错容器的问题。
      // lodash set 内部会按目标路径段做安全合并（已存在则用已有值；为 nil 时按下一段是否数字
      // 自动建 array/object），与历史行为兼容更稳妥。
      set(result, pathArray, transformed);
    }
  }
}

const getOwnProperty = (
  target: Record<string, unknown>,
  key: string,
): unknown =>
  Object.prototype.hasOwnProperty.call(target, key) ? target[key] : undefined;

/**
 * 在嵌套转换配置中查找转换函数
 *
 * 等价于沿 `[...parentsKey, entityKey]` 路径在 `currentTransforms` 上下钻：
 *  - 只读取对象自身属性，避免命中原型链上的 `constructor` / `toString` 等继承函数；
 *  - 中间任意一段不是对象（缺失 / null / 原始值 / 函数等） → 视为找不到，返回 undefined；
 *  - 最终落点必须是 function 才返回，否则返回 undefined。
 *
 * @param currentTransforms - 当前转换配置
 * @param parentsKey - 父级路径
 * @param entityKey - 当前实体键
 * @returns 找到的转换函数或 undefined
 */
function findNestedTransformFunction(
  currentTransforms: Record<string, unknown>,
  parentsKey: React.Key[],
  entityKey: string,
): SearchTransformKeyFn | undefined {
  let cursor: unknown = currentTransforms;
  for (const segment of [...parentsKey.map(String), entityKey]) {
    if (!cursor || typeof cursor !== 'object') return undefined;
    cursor = getOwnProperty(cursor as Record<string, unknown>, segment);
  }
  return typeof cursor === 'function'
    ? (cursor as SearchTransformKeyFn)
    : undefined;
}

/**
 * 判断 `parentsKey` 这条路径上是否曾经穿过一个数组节点。
 *
 * 旧实现用 `!isNaN(Number(key))` 来判断「这一段看起来像数字」就当成数组索引，会把
 *  - 年份字段名 `'2024'`
 *  - ID 字段名 `'0'` / `'007'`
 *
 * 这类「字符串字段名恰好可被解析为数字」的合法用户字段误判为数组索引，导致 transform
 * 返回的对象被错误地合并到当前层而不是 root。这里改为按 `rootValues` 的真实形状逐段下钻，
 * 只要中途任意一段父节点本身是数组就返回 true。
 */
function isInArrayPath(rootValues: unknown, parentsKey: React.Key[]): boolean {
  let cursor: unknown = rootValues;
  for (const segment of parentsKey) {
    if (Array.isArray(cursor)) return true;
    if (cursor == null || typeof cursor !== 'object') return false;
    cursor = cursor[segment as keyof typeof cursor];
  }
  return Array.isArray(cursor);
}

type NestedObjectTransformFn = (
  currentValues: Record<string, unknown>,
  parentsKey: React.Key[] | undefined,
  currentTransforms: Record<string, unknown>,
  rootLevelMerges: unknown[],
  rootAllValues: Record<string, unknown>,
  omitNil: boolean | undefined,
  transformNil: boolean,
) => Record<string, unknown>;

const ARRAY_INDEX_KEY_RE = /^(0|[1-9]\d*)$/;

/**
 * 判断配置节点中是否包含至少一个有效的 transform 函数。
 * 用于排除 null / undefined / 空对象等禁用项，避免影响索引配置分类与无配置嵌套数组的原样保留。
 */
function hasActiveTransform(
  entry: unknown,
  seen: Set<object> = new Set(),
): boolean {
  if (typeof entry === 'function') return true;
  if (
    entry === null ||
    typeof entry !== 'object' ||
    (!Array.isArray(entry) && !isPlainObj(entry))
  ) {
    return false;
  }
  if (seen.has(entry)) return false;
  seen.add(entry);
  return Object.keys(entry).some((key) =>
    hasActiveTransform(
      getOwnProperty(entry as Record<string, unknown>, key),
      seen,
    ),
  );
}

function isIndexedTransformMap(
  transforms: Record<string, unknown>,
  items: unknown[],
): boolean {
  if (Array.isArray(transforms)) return true;
  const activeKeys = Object.keys(transforms).filter((key) =>
    hasActiveTransform(getOwnProperty(transforms, key)),
  );
  if (
    activeKeys.length === 0 ||
    !activeKeys.every((key) => ARRAY_INDEX_KEY_RE.test(key))
  ) {
    return false;
  }

  // 当存在非空元素时，区分「对象形态索引配置」与「以纯数字命名的共享业务字段配置」：
  // 1) 非空元素全部为普通对象：所有行拥有全部有效数字键，或任意函数型数字键命中至少一行该字段 → 共享字段配置
  // 2) 混合数组（同时包含普通对象和非对象元素）：仅当某个函数型数字键 k 对应的 items[k] 本身是拥有字段 k 的普通对象时
  //    按共享字段配置处理，避免把行对象传给字段函数抛 TypeError，同时保留 ['one', { '0': 'two' }] 这类索引配置
  const nonNilItems = items.filter((item) => !isNil(item));
  if (nonNilItems.length > 0) {
    if (nonNilItems.every((item) => isPlainObj(item))) {
      const plainItems = nonNilItems as Record<string, unknown>[];
      const allRowsHaveAllKeys = plainItems.every((item) =>
        activeKeys.every((key) =>
          Object.prototype.hasOwnProperty.call(item, key),
        ),
      );
      const matchesNumericFieldFunction = activeKeys.some(
        (key) =>
          typeof getOwnProperty(transforms, key) === 'function' &&
          plainItems.some((item) =>
            Object.prototype.hasOwnProperty.call(item, key),
          ),
      );
      if (allRowsHaveAllKeys || matchesNumericFieldFunction) {
        return false;
      }
    } else {
      const hasSharedFieldRow = activeKeys.some((key) => {
        const item = items[Number(key)];
        return (
          typeof getOwnProperty(transforms, key) === 'function' &&
          !isNil(item) &&
          isPlainObj(item) &&
          Object.prototype.hasOwnProperty.call(item, key)
        );
      });
      if (hasSharedFieldRow) {
        return false;
      }
    }
  }

  return true;
}

/**
 * 递归处理数组字段的转换，支持按数字索引注册的元素级 transform、嵌套数组以及对象列表。
 */
function processArrayTransforms(
  items: unknown[],
  parentsKey: React.Key[],
  arrayTransforms: Record<string, unknown>,
  rootLevelMerges: unknown[],
  rootAllValues: Record<string, unknown>,
  omitNil: boolean | undefined,
  transformNil: boolean,
  transformNestedObject: NestedObjectTransformFn,
): unknown[] {
  const isIndexedConfig = isIndexedTransformMap(arrayTransforms, items);

  return items.map((arrayItem, arrayIndex) => {
    const itemKey = arrayIndex.toString();
    const itemPath = [...parentsKey, itemKey];
    const rawIndexedTransform = getOwnProperty(arrayTransforms, itemKey);
    const indexedTransform = isIndexedConfig ? rawIndexedTransform : undefined;
    const isPlainObjectItem = arrayItem !== null && isPlainObj(arrayItem);

    // 显式按数组索引注册的 transform（如 name={['dates', 0]} / name={['ranges', 0]}）：
    // - 仅在索引配置（isIndexedConfig）下生效，避免共享字段配置误把数字字段名当作数组索引
    // - 跳过 undefined 槽位（含 set({}, ['dates', 1], v) + cloneDeep 产生的稀疏空位）
    // - omitNil 未显式为 false 或 transformNil=false 时跳过 null
    // - 返回值直接替换当前数组元素（与 processDotPathTransforms 对数组父节点的协议一致）
    const shouldSkipNil =
      isNil(arrayItem) &&
      (arrayItem === undefined || omitNil !== false || !transformNil);
    if (typeof indexedTransform === 'function' && !shouldSkipNil) {
      return (indexedTransform as SearchTransformKeyFn)(
        arrayItem,
        itemPath.map((k) => String(k)),
        rootAllValues,
      );
    }

    if (isNil(arrayItem)) {
      return omitNil === false ? arrayItem : undefined;
    }

    if (Array.isArray(arrayItem)) {
      if (
        !indexedTransform ||
        typeof indexedTransform !== 'object' ||
        !hasActiveTransform(indexedTransform)
      ) {
        return arrayItem;
      }
      return processArrayTransforms(
        arrayItem,
        itemPath,
        indexedTransform as Record<string, unknown>,
        rootLevelMerges,
        rootAllValues,
        omitNil,
        transformNil,
        transformNestedObject,
      );
    }

    // 非对象元素（string/number 等）直接保留，避免被 Object.keys 展开成索引对象
    if (!isPlainObjectItem) return arrayItem;

    // 混合配置（如 { 0: { name: special }, name: upper }）下，当当前行没有同名数字业务字段时，
    // 保留基线优先级——优先使用索引子配置；若行本身拥有该数字字段（如 sharedNestedNumericField），
    // 则交由共享字段配置按字段名处理。
    const hasIndexObjectOverride =
      !isIndexedConfig &&
      rawIndexedTransform != null &&
      typeof rawIndexedTransform === 'object' &&
      !Object.prototype.hasOwnProperty.call(arrayItem, itemKey);

    const itemTransforms = isIndexedConfig
      ? indexedTransform && typeof indexedTransform === 'object'
        ? (indexedTransform as Record<string, unknown>)
        : {}
      : hasIndexObjectOverride
        ? (rawIndexedTransform as Record<string, unknown>)
        : arrayTransforms;

    return transformNestedObject(
      arrayItem as Record<string, unknown>,
      itemPath,
      itemTransforms,
      rootLevelMerges,
      rootAllValues,
      omitNil,
      transformNil,
    );
  });
}

/**
 * 递归处理嵌套对象转换（传统格式）
 *
 * @param currentValues - 当前递归层要处理的 values 子树
 * @param parentsKey - 当前递归层在 root values 上的父级路径
 * @param currentTransforms - 当前递归层对应的 transforms 子树
 * @param rootLevelMerges - 收集所有「应在 root 上合并」的 transform 返回对象
 * @param rootAllValues - 根级表单对象（与 `SearchTransformKeyFn` 第三参一致），整次转换过程中保持不变引用
 * @param omitNil - false 时保留值为 null / undefined 的字段（#8044），
 *   默认 true 保持历史协议"ignore null"
 * @param transformNil - when false, transform is not called for null / undefined values (#9802)
 * @returns 处理后的结果
 *
 * 设计说明：旧实现带有 `visited: Set<unknown>` 用于防止循环引用，但 `transformKeySubmitValue`
 * 入口已经做过 `cloneDeep(values)`，且 antd Form 的 values 由用户输入序列化产生，必然
 * 是 DAG / 树结构（无循环引用），该 Set 是 dead code，已删除以减少递归参数数量。
 */
function processNestedObjectTransforms(
  currentValues: Record<string, unknown>,
  parentsKey: React.Key[] | undefined,
  currentTransforms: Record<string, unknown>,
  rootLevelMerges: unknown[],
  rootAllValues: Record<string, unknown>,
  omitNil: boolean | undefined,
  transformNil: boolean,
): Record<string, unknown> {
  const isArrayValues = Array.isArray(currentValues);
  const currentResult = (isArrayValues ? [] : {}) as Record<string, unknown>;

  if (currentValues == null) {
    return currentResult;
  }

  // 确定要处理的键
  const keysToProcess = isArrayValues
    ? currentValues.map((_: unknown, index: number) => index.toString())
    : Object.keys(currentValues);

  for (const entityKey of keysToProcess) {
    const nextParentsKey = parentsKey
      ? [...parentsKey, entityKey]
      : [entityKey];
    const itemValue = currentValues[entityKey];

    // 查找转换函数（仅读自身属性，避免命中原型链上的 constructor / toString 等方法）
    let transformFunction = getOwnProperty(currentTransforms, entityKey);

    // 如果没找到并且是嵌套路径，尝试在嵌套对象中查找
    if (!transformFunction && parentsKey) {
      transformFunction = findNestedTransformFunction(
        currentTransforms,
        parentsKey,
        entityKey,
      );
    }

    if (
      transformFunction &&
      typeof transformFunction === 'function' &&
      (transformNil || !isNil(itemValue))
    ) {
      const namePath = nextParentsKey.map((k) => String(k));
      const transformed = transformFunction(itemValue, namePath, rootAllValues);

      if (
        typeof transformed === 'object' &&
        transformed !== null &&
        !Array.isArray(transformed)
      ) {
        // 检查当前项是否在数组中（按 root values 的真实数据形状判断，
        // 而不是按路径段「看起来像数字」判断 —— 否则字段名 '2024' 这类会被误判）
        const isInArray = parentsKey
          ? isInArrayPath(rootAllValues, parentsKey)
          : false;

        if (isInArray) {
          // 如果是数组元素内的转换，直接合并到当前结果
          Object.assign(currentResult, transformed);
        } else {
          // 如果不是数组元素，将其存储到 rootLevelMerges 以便在根级别合并
          rootLevelMerges.push(transformed);
        }
      } else {
        // 如果返回原始值，用新键替换
        currentResult[entityKey] = transformed;
      }
    } else if (Array.isArray(itemValue)) {
      // 数组（如 ProFormList 的值）：逐元素递归。
      // transform 配置树可能是数组（namePathSet 按数字索引生成）或对象（'0' 作为 key），
      // 都按索引下钻，保持两种形态兼容（#9129/#9238）。
      // 当前数组没有配置时不能沿用外层配置，否则会误命中列表项里的同名字段。
      const arrayTransformEntry = getOwnProperty(currentTransforms, entityKey);
      const arrayTransforms = (
        arrayTransformEntry && typeof arrayTransformEntry === 'object'
          ? arrayTransformEntry
          : {}
      ) as Record<string, unknown>;
      currentResult[entityKey] = processArrayTransforms(
        itemValue,
        nextParentsKey,
        arrayTransforms,
        rootLevelMerges,
        rootAllValues,
        omitNil,
        transformNil,
        processNestedObjectTransforms,
      );
    } else if (isPlainObj(itemValue) && itemValue != null) {
      // 递归处理嵌套对象（但跳过 null 值）
      const nestedTransforms = getOwnProperty(currentTransforms, entityKey);
      if (nestedTransforms && typeof nestedTransforms === 'object') {
        // 如果当前键有嵌套转换配置，传递嵌套配置
        const nested = processNestedObjectTransforms(
          itemValue as Record<string, unknown>,
          nextParentsKey,
          nestedTransforms as Record<string, unknown>,
          rootLevelMerges,
          rootAllValues,
          omitNil,
          transformNil,
        );
        // 检查是否有任何子属性被转换为对象（会被添加到 rootLevelMerges）
        // 如果 nested 为空或只包含被转换的属性，我们不保留这个对象
        const hasRemainingContent =
          Object.keys(nested).length > 0 ||
          (omitNil === false && Object.keys(itemValue).length === 0);
        if (hasRemainingContent) {
          currentResult[entityKey] = nested;
        }
      } else {
        // 当前对象没有配置，仍需递归处理空值，但不能沿用外层配置，否则会误命中同名字段
        const nested = processNestedObjectTransforms(
          itemValue as Record<string, unknown>,
          nextParentsKey,
          {},
          rootLevelMerges,
          rootAllValues,
          omitNil,
          transformNil,
        );
        currentResult[entityKey] = nested;
      }
    } else if (!isNil(itemValue)) {
      // 历史协议（"ignore null"，详见 tests/utils/index.test.tsx#943）：
      // 没有 transform 配置且值为 null / undefined 的字段会被静默忽略，最终结果里
      // 该字段为 undefined。如果想改成「保留原 null/undefined」需要先评估外部影响
      // 并同步更新该测试，本轮不动。
      currentResult[entityKey] = itemValue;
    } else if (omitNil === false) {
      // #8044:omitNil=false 时保留 null 字段,与 antd Form getFieldsValue 语义对齐
      currentResult[entityKey] = itemValue;
    }
  }

  return currentResult;
}

/**
 * 转换提交值中的键名
 * 支持两种格式的转换配置：
 * 1. 点号路径格式：'users.0.name' => 转换嵌套路径的值
 * 2. 传统嵌套对象格式：{ users: { 0: { name: transformFn } } }
 *
 * @param values - 要转换的值对象
 * @param dataFormatMapRaw - 转换配置映射
 * @param omitNil - false 时保留值为 null / undefined 的字段（#8044），
 *   默认保持历史协议"ignore null"
 * @param transformNil - when false, transform is not called for null / undefined values;
 *   the field is kept or dropped by omitNil instead (#9802). Defaults to true
 * @returns 转换后的值对象
 */
export const transformKeySubmitValue = <T>(
  values: T,
  dataFormatMapRaw: Record<string, DataFormatMapValue>,
  omitNil?: boolean,
  transformNil = true,
): T => {
  // 过滤掉空值的转换配置
  const dataFormatMap = filterNilTransforms(dataFormatMapRaw);

  // 如果没有有效的转换配置，直接返回原值
  if (Object.keys(dataFormatMap).length < 1) {
    return values;
  }

  // 在服务端环境下直接返回原值
  if (typeof window === 'undefined') {
    return values;
  }

  // 如果 value 是 string | null | Array | Blob 类型其中之一，直接返回
  // 形如 {key: [File, File]} 的表单字段当进行第二次递归时会导致其直接越过 typeof value !== 'object' 这一判断
  // https://github.com/ant-design/pro-components/issues/2071
  if (
    typeof values !== 'object' ||
    values === null ||
    isNil(values) ||
    values instanceof Blob
  ) {
    return values;
  }

  // 创建一个深拷贝来避免修改原始数据
  let result = cloneDeep(values) as Record<string, unknown>;

  // 分别处理不同格式的转换配置
  const { dotPathTransforms, objectTransforms } =
    separateTransformFormats(dataFormatMapRaw);

  // 处理点号路径格式的转换（如 'users.0.name'）
  processDotPathTransforms(result, dotPathTransforms, transformNil);

  // 收集所有「应在 root 上合并」的 transform 返回对象
  const rootLevelMerges: unknown[] = [];

  // 处理传统的嵌套对象格式转换（向后兼容）
  if (Object.keys(objectTransforms).length > 0) {
    result = processNestedObjectTransforms(
      result,
      undefined,
      objectTransforms,
      rootLevelMerges,
      result,
      omitNil,
      transformNil,
    );
  }

  // 将所有根级合并对象合并到最终结果
  for (const obj of rootLevelMerges) {
    Object.assign(result, obj);
  }

  return result as T;
};
