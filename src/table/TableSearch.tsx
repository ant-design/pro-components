import React from 'react';
import type { ParamsType } from '../provider';
import FormRender from './components/Form';
import type { ActionType, ProTableProps } from './typing';

export type TableSearchProps<
  T extends object,
  U extends ParamsType,
  ValueType,
> = {
  search: ProTableProps<T, U, ValueType>['search'];
  type: ProTableProps<T, U, ValueType>['type'];
  pagination: ProTableProps<T, U, ValueType>['pagination'];
  beforeSearchSubmit: ProTableProps<T, U, ValueType>['beforeSearchSubmit'];
  actionRef: React.MutableRefObject<ActionType | undefined>;
  columns: ProTableProps<T, U, ValueType>['columns'];
  onFormSearchSubmit: <Y extends ParamsType>(values: Y) => unknown;
  ghost: ProTableProps<T, U, ValueType>['ghost'];
  onReset: ProTableProps<T, U, ValueType>['onReset'];
  onSubmit: ProTableProps<T, U, ValueType>['onSubmit'];
  loading: boolean;
  manualRequest: ProTableProps<T, U, ValueType>['manualRequest'];
  form: ProTableProps<T, U, ValueType>['form'];
  formRef: NonNullable<ProTableProps<T, U, ValueType>['formRef']>;
  cardBordered: ProTableProps<T, U, ValueType>['cardBordered'];
  dateFormatter: ProTableProps<T, U, ValueType>['dateFormatter'];
  searchFormRender: ProTableProps<T, U, ValueType>['searchFormRender'];
  proTableProps: ProTableProps<T, U, ValueType>;
};

export function TableSearch<T extends object, U extends ParamsType, ValueType>(
  props: TableSearchProps<T, U, ValueType>,
): React.ReactNode {
  const {
    search,
    type,
    pagination,
    beforeSearchSubmit,
    actionRef,
    columns,
    onFormSearchSubmit,
    ghost,
    onReset,
    onSubmit,
    loading,
    manualRequest,
    form,
    formRef,
    cardBordered,
    dateFormatter,
    searchFormRender,
    proTableProps,
  } = props;

  const node =
    search === false && type !== 'form' ? null : (
      <FormRender<T, U>
        pagination={pagination}
        beforeSearchSubmit={beforeSearchSubmit}
        action={actionRef}
        columns={columns as ProTableProps<T, U, unknown>['columns']}
        onFormSearchSubmit={(values) => {
          onFormSearchSubmit(values);
        }}
        ghost={ghost}
        onReset={onReset}
        onSubmit={onSubmit}
        loading={loading}
        manualRequest={manualRequest}
        search={search}
        form={form}
        formRef={formRef}
        type={type || 'table'}
        cardBordered={cardBordered}
        dateFormatter={dateFormatter}
      />
    );

  if (searchFormRender && node) {
    return <>{searchFormRender(proTableProps, node)}</>;
  }
  return node;
}
