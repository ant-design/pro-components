import { useFieldFetchData } from '../../../es/field/components/Select';
import type { SearchSelectProps } from '../../../es/field/components/Select/SearchSelect';
import React from 'react';
import {
  BetaSchemaForm,
  ProField,
  ProFormContext,
  ProFormField,
  ProList,
  ProFormList,
  ProTable,
  StepsForm,
  useControlModel,
  type ProColumns,
  type ProFormColumnsType,
  type ProFormInstance,
  type ProListMetas,
  type ProFieldRequestData,
} from '../../../es';
import {
  FieldText,
  FieldCascader,
  FieldSlider,
  FieldTimePicker,
  FieldTimeRangePicker,
  FieldDatePicker,
  FieldProgress,
  FieldImage,
  FieldDigitRange,
  FieldMoney,
} from '../../../es/field';

interface Row {
  id: number;
  title: string;
}
interface SearchParams {
  title: string;
}
interface Option {
  label: string;
  value: string;
  extra: number;
}
interface Control {
  placeholder?: string;
}
const control: Control = { placeholder: 'Title' };
const options: Option[] = [{ label: 'One', value: '1', extra: 1 }];
const request: ProFieldRequestData = async () => options;
export const metas: ProListMetas = { actions: { cardActionProps: 'extra' } };
const column: ProColumns<Row, 'text', string> = {
  dataIndex: 'title',
  renderText: (value: string) => value.toUpperCase(),
  editable: (value: string) => value.length > 0,
};
const count: ProColumns<Row, 'text', number> = {
  dataIndex: 'id',
  renderText: (value) => value.toFixed(),
};
const schema: ProFormColumnsType<Row, 'text', string> = {
  dataIndex: 'title',
  renderText: (value: string) => value.toUpperCase(),
  formItemRender: (item, { defaultRender }) => defaultRender(item),
};
export function Controls() {
  const ref = React.useRef<ProFormInstance<SearchParams>>();
  const selection: Pick<SearchSelectProps, 'options'> = { options };
  useFieldFetchData({ text: '', fieldProps: { options: selection.options } });
  useFieldFetchData({ text: '', fieldProps: { options } });
  const field = React.useContext(ProFormContext).getFieldFormatValue?.('title');
  useControlModel(
    { value: 1, onChange: (value: number) => value.toFixed() },
    {},
  );
  return (
    <>
      {typeof field === 'string' && field.toUpperCase()}
      <ProField fieldProps={control} request={request} />
      <ProFormField proFieldProps={{ render: (_text, _props, dom) => dom }} />
      <StepsForm<Row, SearchParams> formRef={ref}>
        <StepsForm.StepForm />
      </StepsForm>
      <ProTable<Row> columns={[column, count]} />
      <BetaSchemaForm<Row> columns={[schema]} />
      <ProList<Row, SearchParams> />
      <ProFormList<Row>
        name="rows"
        creatorRecord={() => ({ id: 1, title: 'New' })}
      >
        {(_field, _index, action) => (
          <button onClick={() => action.setCurrentRowData({ title: 'Saved' })}>
            {action.getCurrentRowData().title}
          </button>
        )}
      </ProFormList>
      <FieldText
        text=""
        fieldProps={{ allowClear: true, maxLength: 80, disabled: true }}
      />
      <FieldCascader
        text=""
        fieldProps={{
          onChange: (value: (string | number | null)[]) => value.join('/'),
        }}
      />
      <FieldSlider text="" fieldProps={{ range: true, value: [20, 80] }} />
      <FieldTimePicker text="" fieldProps={{ disabled: true, minuteStep: 5 }} />
      <FieldTimeRangePicker
        text={[]}
        fieldProps={{ allowClear: true, disabled: [true, false] }}
      />
      <FieldDatePicker
        text=""
        format="DD/MM/YYYY"
        fieldProps={{ value: '31/12/2026' }}
      />
      <FieldProgress text={20} mode="edit" fieldProps={{ min: 0, max: 100 }} />
      <FieldImage text="" mode="edit" fieldProps={{ maxLength: 500 }} />
      <FieldDigitRange
        text={[]}
        fieldProps={{ min: 0, max: 100, precision: 1 }}
      />
      <FieldMoney
        text={0}
        fieldProps={{ onBlur: (value: string) => value.trim() }}
      />
    </>
  );
}
