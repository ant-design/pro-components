import { omit } from '@rc-component/util';
import type { FormItemProps } from 'antd';
import { ConfigProvider, Table } from 'antd';
import { clsx } from 'clsx';
import React, { useContext, useMemo, useRef } from 'react';
import ProCard from '../../../card';
import type {
  BaseCompactFilterProps,
  BaseQueryFilterProps,
  ProFormInstance,
  ProFormProps,
} from '../../../form';
import {
  createSchemaForm,
  searchLayouts,
} from '../../../form/components/SchemaForm/createSchemaForm';
import { ProProvider } from '../../../provider';
import type { ProSchemaComponentTypes } from '../../../utils';
import type { ActionType, ProColumns, ProTableProps } from '../../typing';
import { resolveTableCardVariant } from '../../utils/index';

const TableSchemaForm = /* @__PURE__ */ createSchemaForm(searchLayouts);

function toLowerLine(str: string) {
  const result = str.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`);
  return result.startsWith('-') ? result.slice(1) : result;
}

export type SearchConfig = BaseQueryFilterProps &
  BaseCompactFilterProps & {
    filterType?: 'query' | 'light' | 'compact';
  };

/**
 * 获取当前选择的 Form Layout 配置
 *
 * @param isForm
 * @param searchConfig
 * @returns LightFilter | CompactFilter | QueryFilter | ProForm
 */
const getFormCompetent = (
  isForm: boolean,
  searchConfig?: SearchConfig | false,
): 'Form' | 'LightFilter' | 'CompactFilter' | 'QueryFilter' => {
  if (!isForm && searchConfig !== false) {
    if (searchConfig?.filterType === 'light') {
      return 'LightFilter';
    }
    if (searchConfig?.filterType === 'compact') {
      return 'CompactFilter';
    }
    return 'QueryFilter';
  }
  return 'Form';
};

/**
 * 获取需要传给相应表单的props
 *
 * @param searchConfig
 * @param name
 */
const getFromProps = (
  isForm: boolean,
  searchConfig: SearchConfig | false | undefined,
  name: string,
): Record<string, unknown> => {
  // SearchConfig 为 BaseQueryFilterProps & BaseCompactFilterProps 交集
  // （最小改动，判别联合改动面过大暂保留），运行时按分支 omit 掉
  // 不属于当前筛选形态的专属 props，避免透传到 antd Form 产生未知 prop。
  const compactOnlyProps = [
    'defaultActiveFields',
    'overflow',
    'placeholder',
    'status',
    'tagMaxWidth',
    'tagRender',
  ] as const;
  const lightOnlyProps = [
    'collapse',
    'collapseLabel',
    'footerRender',
    'placement',
    'popoverProps',
    'variant',
  ] as const;
  const queryOnlyProps = [
    'labelWidth',
    'defaultCollapsed',
    'defaultColsNumber',
    'defaultFormItemsNumber',
    'span',
    'split',
    'searchGutter',
    'showHiddenNum',
    'submitterColSpanProps',
    'containerStyle',
    'collapsed',
    'onCollapse',
    'collapseRender',
    'hiddenNum',
    'layout',
    'optionRender',
    // 注意：'form' 不在此列。search.form 是调用方传入的外部表单实例，
    // LightFilter/CompactFilter/QueryFilter 都应透传（此前 LightFilter
    // 分支误删，导致外部实例控制不到实际搜索表单）。
  ] as const;

  if (!isForm && name === 'LightFilter') {
    // 传给轻量筛选表单的配置
    // 搜索筛选场景不应校验 columns 的 formItemProps.rules：
    // LightFilter 值变更即触发查询，rules 会阻塞提交导致无法查询（#9079）。
    // 显式传入 ignoreRules 时以用户配置为准
    return omit(
      {
        ignoreRules: true,
        ...searchConfig,
      } as Record<string, unknown>,
      [
        ...queryOnlyProps,
        ...compactOnlyProps,
        'onClear',
        'searchText',
        'resetText',
        'filterType',
      ],
    );
  }

  if (!isForm && name === 'CompactFilter') {
    // 传给紧凑筛选表单的配置：与 LightFilter 一样默认忽略 rules，
    // 并丢弃 QueryFilter/LightFilter 专属的栅格/折叠配置。
    // placement/popoverProps/variant/searchText/resetText 为 compact 有效 props，保留。
    return omit(
      {
        ignoreRules: true,
        ...searchConfig,
      } as Record<string, unknown>,
      [
        ...queryOnlyProps,
        'collapse',
        'collapseLabel',
        'footerRender',
        'filterType',
      ],
    );
  }

  if (!isForm) {
    // 传给 QueryFilter 的配置
    return omit(
      {
        labelWidth: searchConfig ? searchConfig?.labelWidth : undefined,
        defaultCollapsed: true,
        ...searchConfig,
      } as Record<string, unknown>,
      [...compactOnlyProps, ...lightOnlyProps, 'onClear', 'filterType'],
    );
  }
  return {};
};

const getFormConfigs = (
  isForm: boolean,
  formConfig: Omit<ProFormProps, 'form'> & { ignoreRules?: boolean },
  searchConfig?: SearchConfig | false,
) => {
  if (isForm) {
    // 传给Form的配置
    return omit(formConfig, ['ignoreRules']);
  }
  // 传给Filter的配置。ignoreRules 优先级：显式 form.ignoreRules >
  // 显式 search.ignoreRules > 默认 true。getFormConfigs 在 JSX 中后展开，
  // 若只写默认 true 会覆盖 search 里显式的 false。
  const ignoreRules =
    formConfig.ignoreRules ??
    (searchConfig ? searchConfig.ignoreRules : undefined) ??
    true;
  return { ...formConfig, ignoreRules };
};

export type TableFormItem<T, U = Record<string, unknown>> = {
  onSubmit?: (value: T, firstLoad: boolean) => void;
  onReset?: (value: T, options?: { isClear?: boolean }) => void;
  form?: Omit<ProFormProps, 'form'>;
  type?: ProSchemaComponentTypes;
  dateFormatter?: ProTableProps<T, U, unknown>['dateFormatter'];
  search?: false | SearchConfig;
  columns: ProColumns<U, unknown>[];
  formRef: React.MutableRefObject<ProFormInstance | undefined | null>;
  submitButtonLoading?: boolean;
  manualRequest?: boolean;
  /** 是否显示边框；未传时回退到 ConfigProvider.card.variant，默认无边框 */
  bordered?: boolean;
  action: React.MutableRefObject<ActionType | undefined>;
  ghost?: boolean;
} & Omit<FormItemProps, 'children' | 'onReset'>;

/**
 * 这里会把 列配置转化为 form 表单
 *
 * @param param0
 * @returns
 */
const FormRender = <T, U = Record<string, unknown>>({
  onSubmit,
  formRef,
  dateFormatter = 'string',
  type,
  columns,
  action,
  ghost,
  manualRequest,
  onReset,
  submitButtonLoading,
  search: searchConfig,
  form: formConfig,
  bordered,
}: TableFormItem<T, U>) => {
  const { hashId } = useContext(ProProvider);
  const isForm = type === 'form';

  const {
    getPrefixCls,
    // bordered 未配置时的回退来源
    card: cardConfig,
  } = useContext(ConfigProvider.ConfigContext);

  const className = getPrefixCls('pro-table-search');
  const formClassName = getPrefixCls('pro-table-form');

  const competentName = useMemo(
    () => getFormCompetent(isForm, searchConfig),
    [searchConfig, isForm],
  );

  // CompactFilter 清除全部条件先触发 onClear 再 onReset({})：标记本次
  // onReset 为清除语义，表格侧据此跳过必填校验（清除不等于恢复初始）。
  const clearPendingRef = useRef(false);

  const columnsList = useMemo(() => {
    return columns
      .filter((item) => {
        if (item === Table.EXPAND_COLUMN || item === Table.SELECTION_COLUMN) {
          return false;
        }
        if (item.search === false && type !== 'form') {
          return false;
        }
        if (type === 'form' && item.hideInForm) {
          return false;
        }
        return true;
      })
      .map((item) => {
        // #9002 未显式配置 valueType 时保留 undefined（缺省标记），
        // 让 ProFieldCore 依据「是否显式传入」决定 valueEnum → select 的推断；
        // 仅 table 场景下的 textarea/jsonCode/code 需要强转为 text
        const isTableOnlyCodeType =
          ['textarea', 'jsonCode', 'code'].includes(
            item?.valueType as string,
          ) && type === 'table';
        const finalValueType = isTableOnlyCodeType
          ? 'text'
          : (item?.valueType as 'text' | undefined);
        const columnKey = item?.key || item?.dataIndex?.toString();

        return {
          ...item,
          width: undefined,
          ...(item.search && typeof item.search === 'object'
            ? item.search
            : {}),
          valueType: finalValueType,
          proFieldProps: {
            ...((competentName === 'LightFilter' ||
              competentName === 'CompactFilter') &&
            item.proFieldProps?.light === undefined
              ? { light: true }
              : {}),
            ...item.proFieldProps,
            proFieldKey: columnKey ? `table-field-${columnKey}` : undefined,
          },
        };
      });
  }, [columns, type, competentName]);

  // 传给每个表单的配置，理论上大家都需要
  const loadingProps = {
    submitter: {
      submitButtonProps: {
        loading: submitButtonLoading,
      },
    },
  };

  const formNode = (
    <TableSchemaForm<T>
      key={competentName}
      // competentName 为联合类型，TableSchemaForm 的判别联合 props 无法据此窄化；
      // 运行时值不变，仅绕过类型层面的联合匹配。
      layoutType={competentName as never}
      columns={columnsList as import('../../../form').ProFormColumnsType<T>[]}
      type={type}
      {...loadingProps}
      {...(getFromProps(isForm, searchConfig, competentName) as object)}
      {...(getFormConfigs(isForm, formConfig || {}, searchConfig) as Omit<
        ProFormProps<T>,
        'form' | 'action' | 'variant'
      >)}
      formRef={
        formRef as React.MutableRefObject<ProFormInstance<T> | undefined>
      }
      action={action}
      dateFormatter={dateFormatter}
      onInit={(values: T, form) => {
        formRef.current = form as ProFormInstance;
        // 触发一个 submit，之所以这里触发是为了保证 value 都被 format了
        if (type !== 'form') {
          // 修改 pageSize，变成从 url 中获取的
          const pageInfo = action.current?.pageInfo;
          // 从 values 里获取是因为有时候要从 url中获取的 pageSize。
          const { current = pageInfo?.current, pageSize = pageInfo?.pageSize } =
            values as { current?: string; pageSize?: string };
          action.current?.setPageInfo?.({
            ...pageInfo,
            current: parseInt(String(current), 10),
            pageSize: parseInt(String(pageSize), 10),
          });
          /** 如果是手动模式不需要提交 */
          if (manualRequest) return;
          // #9781:首屏查询也要执行字段的 transform。
          // onInit 的 values 只做了日期格式化（formatValue），没有执行 transform，
          // 导致首屏请求参数和用户手动搜索的参数结构不一致。
          // 这里改用 getFieldsFormatValue —— 和手动提交（onFinish）走同一条管线；
          // 传 true 是为了保留首屏原本的取值范围（getFieldsValue(true)），
          // 只额外补上 transform 这一步。
          onSubmit?.((form?.getFieldsFormatValue?.(true) ?? values) as T, true);
        }
      }}
      onClear={
        competentName === 'CompactFilter'
          ? () => {
              clearPendingRef.current = true;
              // 用户在 search 配置里传的 onClear 同样要通知
              if (searchConfig && typeof searchConfig === 'object') {
                searchConfig.onClear?.();
              }
            }
          : undefined
      }
      onReset={(values: unknown) => {
        const isClear = clearPendingRef.current;
        clearPendingRef.current = false;
        onReset?.(values as T, { isClear });
      }}
      onFinish={(values: T) => {
        return onSubmit?.(values, false);
      }}
      initialValues={formConfig?.initialValues}
    />
  );

  // 轻量/紧凑筛选是内联控件条：Table.tsx 会把它插进工具栏左侧，
  // 套 ProCard（antd 路径 borderless = 白底 + 圆角 + 阴影）会形成卡中卡。
  // 回到平铺 div：保留皮肤类对齐 token，但不呈现卡片的形（圆角/阴影/边框），
  // cardBordered.search 仅作用于查询表单块，对 light/compact 静默失效。
  if (competentName === 'LightFilter' || competentName === 'CompactFilter') {
    return (
      <div
        className={clsx(hashId, className, getPrefixCls('pro-card'), {
          [getPrefixCls('pro-table-search-light-filter')]:
            competentName === 'LightFilter',
          [getPrefixCls('pro-table-search-compact-filter')]:
            competentName === 'CompactFilter',
          [`${className}-ghost`]: ghost,
          [(searchConfig as { className: string })?.className]:
            searchConfig !== false && searchConfig?.className,
        })}
      >
        {formNode}
      </div>
    );
  }

  return (
    <ProCard
      // 搜索区复用 ProCard（基础路径即 antd Card），与表格区皮肤对齐。
      // QueryFilter 自带 padding，body 置 0 避免与 Card 默认 padding 叠加。
      // cardBordered > ConfigProvider.card.variant > borderless（无 cardProps）
      variant={resolveTableCardVariant(
        'search',
        bordered,
        undefined,
        cardConfig?.variant,
      )}
      ghost={ghost}
      className={clsx(hashId, className, {
        [formClassName]: isForm,
        [getPrefixCls(`pro-table-search-${toLowerLine(competentName)}`)]: true,
        [`${className}-ghost`]: ghost,
        [(searchConfig as { className: string })?.className]:
          searchConfig !== false && searchConfig?.className,
      })}
      styles={{
        body: { padding: 0 },
      }}
    >
      {formNode}
    </ProCard>
  );
};

export default FormRender;
