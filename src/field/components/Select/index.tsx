import { useControlledState } from '@rc-component/util';
import type { GetRef } from 'antd';
import { ConfigProvider, Select } from 'antd';
import React, { useImperativeHandle, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { useDebounceValue } from '../../../utils/hooks/useDebounceValue';
import { useDeepCompareEffect } from '../../../utils/hooks/useDeepCompareEffect';
import useDeepCompareMemo from '../../../utils/hooks/useDeepCompareMemo';
import { useRefFunction } from '../../../utils/hooks/useRefFunction';
import { nanoid } from '../../../utils/nanoid';
import { objectToMap } from '../../../utils/proFieldParsingText';
import type {
  ProFieldValueEnumType,
  RequestOptionsType,
} from '../../../utils/typing';
import {
  isProFieldEditOrUpdateMode,
  isProFieldReadMode,
} from '../../internal/fieldMode';
import { useFieldIntl as useIntl } from '../../internal/useFieldIntl';
import { proFieldParsingValueEnumToArray } from '../../internal/valueEnumToArray';
import { FieldSelectLightEdit } from './FieldSelectLightEdit';
import { FieldSelectRead } from './FieldSelectRead';
import { FieldSelectSearchEdit } from './FieldSelectSearchEdit';
import type { FieldSelectProps, SelectFieldProps } from './types';

export type { FieldSelectProps };

// Cascader accepts null in static options. The shared request contract and
// Select continue to use non-null values.
type FetchOption = {
  label?: React.ReactNode;
  value?: string | number | boolean | null;
  children?: FetchOption[];
  options?: FetchOption[];
};
type FetchResult<T> = [boolean, T[], (keyWord?: string) => void, () => void];

function getOptionChildren({ children, options }: FetchOption) {
  // fieldNames.children can point at the same array as options.
  if (!children || children === options) return options ?? [];
  return options ? [...children, ...options] : children;
}

/**
 * 递归筛选 item
 *
 * @param item
 * @param keyWords
 * @returns
 */
function filterByItem(item: FetchOption, keyWords?: string): boolean {
  if (!keyWords) return true;
  if (
    item?.label?.toString().toLowerCase().includes(keyWords.toLowerCase()) ||
    item?.value?.toString().toLowerCase().includes(keyWords.toLowerCase())
  ) {
    return true;
  }
  return getOptionChildren(item).some((child) => filterByItem(child, keyWords));
}

/**
 * 把 value 的枚举转化为数组
 *
 * @param valueEnumParams
 */
export { proFieldParsingValueEnumToArray };

type FetchProps<T> = FieldSelectProps<{
  options?: T[];
  treeData?: T[];
  fieldNames?: { children?: string; label?: string; value?: string };
  searchValue?: string;
  showSearch?: boolean | object;
  filterOption?: unknown;
  debounceTime?: number;
}> & {
  proFieldKey?: React.Key;
  defaultKeyWords?: string;
  cacheForSwr?: boolean;
};
export function useFieldFetchData(
  props: FetchProps<RequestOptionsType>,
): FetchResult<RequestOptionsType>;
export function useFieldFetchData(
  props: FetchProps<FetchOption>,
): FetchResult<FetchOption>;
export function useFieldFetchData(
  props: FetchProps<FetchOption>,
): FetchResult<FetchOption> {
  const { cacheForSwr, fieldProps } = props;
  const initialControlledSearchValue =
    typeof fieldProps?.showSearch === 'object' &&
    'searchValue' in fieldProps.showSearch &&
    typeof fieldProps.showSearch.searchValue === 'string'
      ? fieldProps.showSearch.searchValue
      : fieldProps?.searchValue;

  const [keyWords, setKeyWords] = useState<string | undefined>(
    initialControlledSearchValue ?? props.defaultKeyWords,
  );
  /** Key 是用来缓存请求的，如果不在是有问题 */
  const [cacheKey] = useState(() => {
    if (props.proFieldKey) {
      return props.proFieldKey.toString();
    }
    if (props.request) {
      return nanoid();
    }
    return 'no-fetch';
  });

  const proFieldKeyRef = useRef(cacheKey);

  const getOptionsFormValueEnum = useRefFunction(
    (coverValueEnum: ProFieldValueEnumType) => {
      return proFieldParsingValueEnumToArray(objectToMap(coverValueEnum)).map(
        ({ value, text, ...rest }) => ({
          label: text,
          value,
          key: value ?? undefined,
          ...rest,
        }),
      );
    },
  );

  const defaultOptions = useDeepCompareMemo(() => {
    if (!fieldProps) return undefined;
    const data = fieldProps?.options || fieldProps?.treeData;
    if (!data) return undefined;
    const { children, label, value } = fieldProps.fieldNames || {};
    const traverseFieldKey = (
      _options: typeof options,
      type: 'children' | 'label' | 'value',
    ) => {
      if (!_options?.length) return;
      const length = _options.length;
      let i = 0;
      while (i < length) {
        const cur = _options[i++] as Record<string, unknown>;
        const source =
          type === 'children' ? children : type === 'label' ? label : value;
        if (
          source &&
          ((children && cur[children]) ||
            (label && cur[label]) ||
            (value && cur[value]))
        ) {
          cur[type] = cur[source];
          const nested = children && cur[children];
          if (Array.isArray(nested)) traverseFieldKey(nested, type);
        }
      }
    };

    if (children) traverseFieldKey(data, 'children');
    if (label) traverseFieldKey(data, 'label');
    if (value) traverseFieldKey(data, 'value');
    return data;
  }, [fieldProps]);

  const [options, setOptions] = useControlledState<FetchOption[]>(
    () => (props.valueEnum ? getOptionsFormValueEnum(props.valueEnum) : []),
    defaultOptions,
  );

  useDeepCompareEffect(() => {
    // 优先使用 fieldProps?.options
    if (
      !props.valueEnum ||
      props.fieldProps?.options ||
      props.fieldProps?.treeData
    )
      return;
    setOptions(getOptionsFormValueEnum(props.valueEnum));
  }, [props.valueEnum]);

  const swrKey = useDebounceValue(
    [proFieldKeyRef.current, props.params, keyWords] as const,
    props.debounceTime ?? props?.fieldProps?.debounceTime ?? 0,
    [props.params, keyWords],
  );

  const {
    data,
    mutate: setLocaleData,
    isValidating,
  } = useSWR(
    () => {
      if (!props.request) {
        return null;
      }

      return swrKey;
    },
    ([, params, kw]) =>
      props.request!(
        {
          ...params,
          keyWords: kw,
        },
        props,
      ),
    {
      revalidateIfStale: !cacheForSwr,
      revalidateOnReconnect: cacheForSwr,
      shouldRetryOnError: false,
      revalidateOnFocus: false,
    },
  );

  const resOptions = useMemo(() => {
    const opt = options?.map((item) => {
      if (typeof item === 'string') {
        return {
          label: item,
          value: item,
        };
      }
      if (item.children || item.options) {
        const childrenOptions = getOptionChildren(item).filter((mapItem) => {
          return filterByItem(mapItem, keyWords);
        });
        return {
          ...item,
          children: childrenOptions,
          options: childrenOptions,
        };
      }
      return item;
    });

    // filterOption 为 true 时 filter数据, filterOption 默认为true
    if (
      props.fieldProps?.filterOption === true ||
      props.fieldProps?.filterOption === undefined
    ) {
      return opt?.filter((item) => {
        if (!item) return false;
        if (!keyWords) return true;
        return filterByItem(item, keyWords);
      });
    }

    return opt;
  }, [options, keyWords, props.fieldProps?.filterOption]);

  return [
    isValidating,
    props.request ? (data as FetchOption[]) : resOptions,
    (fetchKeyWords?: string) => {
      setKeyWords(fetchKeyWords);
    },
    () => {
      setKeyWords(undefined);
      setLocaleData([], false);
    },
  ];
}

/**
 * 可以根据 valueEnum 来进行类型的设置
 *
 * @param
 */
const FieldSelect: React.ForwardRefRenderFunction<unknown, SelectFieldProps> = (
  props,
  ref,
) => {
  const {
    mode,
    valueEnum,
    render,
    formItemRender,
    request: _request,
    fieldProps,
    light,
    proFieldKey: _proFieldKey,
    params: _params,
    label,
    variant,
    id,
    lightLabel,
    labelTrigger,
  } = props;

  const inputRef = useRef<GetRef<typeof Select>>(null);
  const intl = useIntl();
  const { fieldNames } = fieldProps ?? {};

  const [loading, options, fetchData, resetData] = useFieldFetchData(props);
  const { componentSize: componentSizeFromConfig } =
    ConfigProvider?.useConfig?.() || {
      componentSize: undefined,
    };
  const componentSize = componentSizeFromConfig ?? 'middle';
  const { select } = React.useContext(ConfigProvider.ConfigContext);
  useImperativeHandle(
    ref,
    () => ({
      ...(inputRef.current || {}),
      fetchData: (keyWord: string) => fetchData(keyWord),
    }),
    [fetchData],
  );

  const optionsValueEnum = useMemo(() => {
    if (!isProFieldReadMode(mode)) return;

    const {
      label: labelPropsName = 'label',
      value: valuePropsName = 'value',
      options: optionsPropsName = 'options',
    } = fieldNames || {};

    const valuesMap = new Map();

    const traverseOptions = (_options: typeof options) => {
      if (!_options?.length) {
        return valuesMap;
      }
      const length = _options.length;
      let i = 0;
      while (i < length) {
        const cur = _options[i++] as Record<string, unknown>;
        valuesMap.set(cur[valuePropsName], cur[labelPropsName]);
        const nested = cur[optionsPropsName];
        if (Array.isArray(nested)) traverseOptions(nested);
      }
      return valuesMap;
    };

    return traverseOptions(options);
  }, [fieldNames, mode, options]);

  if (isProFieldReadMode(mode)) {
    return (
      <FieldSelectRead
        mode={mode}
        valueEnum={valueEnum}
        render={render}
        fieldProps={fieldProps}
        optionsValueEnum={optionsValueEnum}
        {...props}
      />
    );
  }

  if (isProFieldEditOrUpdateMode(mode)) {
    const sharedEditProps = {
      mode,
      formItemRender,
      id,
      label,
      variant,
      intl,
      loading,
      options,
      fetchData,
      resetData,
      inputRef,
      ...props,
      fieldProps:
        select?.allowClear === undefined || fieldProps?.allowClear !== undefined
          ? fieldProps
          : { ...fieldProps, allowClear: select.allowClear },
    };
    if (light) {
      return (
        <FieldSelectLightEdit
          lightLabel={lightLabel}
          labelTrigger={labelTrigger}
          {...sharedEditProps}
          componentSize={componentSize}
        />
      );
    }
    return <FieldSelectSearchEdit {...sharedEditProps} />;
  }
  return null;
};

export default React.forwardRef(FieldSelect);
