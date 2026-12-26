import FieldSelect from '../../src/field/components/Select';
import FieldTimePicker from '../../src/field/components/TimePicker';
import FieldRangePicker from '../../src/field/components/RangePicker';
import { FieldTimeRangePicker } from '../../src/field/components/TimePicker';
import FieldMoney from '../../src/field/components/Money';
import { parseValueToDay } from '../../src/utils/parseValueToMoment';
import { fireEvent, render, renderHook } from '@testing-library/react';
import React from 'react';
import { expect, it, vi } from 'vitest';
import { ProField } from '../../src/field';
import renderers from '../../src/field/ValueTypeToComponent';
import { useFieldFetchData } from '../../src/field/components/Select';
import type { RequestOptionsType } from '../../src/utils';
import { InlineErrorFormItem } from '../../src/utils/components/InlineErrorFormItem';

it('preserves field values and mode across built-in read and edit adapters', () => {
  const input = {
    image: 'url',
    dateWeekRange: ['start', 'end'],
    dateMonthRange: ['start', 'end'],
    dateQuarterRange: ['start', 'end'],
    dateYearRange: ['start', 'end'],
    dateMonth: '2026-03',
    dateQuarter: '2026-Q3',
    timeRange: ['12:00', '16:00'],
    code: 'let x',
    digitRange: [0, 5],
    radio: 'a',
    rate: 3,
    segmented: 'b',
    slider: 2,
    switch: true,
    checkbox: ['a'],
    color: '#123456',
    treeSelect: 'a',
    textarea: 'a',
    password: 'a',
    cascader: 'a',
    progress: 50,
    money: 0,
    percent: 30,
    second: 5,
    radioButton: 'x',
    option: 'a',
    select: 'b',
    text: 'title',
  };
  for (const type of Object.keys(input) as (keyof typeof input)[]) {
    for (const mode of ['read', 'edit'] as const) {
      const fn =
        mode === 'read'
          ? renderers[type].render
          : renderers[type].formItemRender;
      const dom = fn?.(input[type], { mode }, <span />);
      expect(React.isValidElement(dom), type).toBe(true);
      if (React.isValidElement(dom))
        expect(dom.props, type).toMatchObject({ text: input[type], mode });
    }
  }
});

it('calls control and form blur handlers on a text field', () => {
  const fieldBlur = vi.fn();
  const formBlur = vi.fn();
  const change = vi.fn();
  const view = render(
    <ProField
      mode="edit"
      valueType="text"
      fieldProps={{ onBlur: fieldBlur, onChange: change }}
      onBlur={formBlur}
    />,
  );
  const input = view.getByRole('textbox');
  fireEvent.change(input, { target: { value: 'updated' } });
  fireEvent.blur(input);
  expect(fieldBlur).toHaveBeenCalledOnce();
  expect(formBlur).toHaveBeenCalledOnce();
  expect(change).toHaveBeenCalledOnce();
});

it('searches a mapped group exactly once even when children aliases options', () => {
  const readLabel = vi.fn(() => 'target');
  let node: RequestOptionsType = {
    get label() {
      return readLabel();
    },
    value: 'leaf',
  };
  for (let i = 0; i < 12; i++) node = { label: 'parent', options: [node] };
  const fieldProps = { options: [node], fieldNames: { children: 'options' } };
  const { result } = renderHook(() =>
    useFieldFetchData({ text: '', fieldProps, defaultKeyWords: 'missing' }),
  );
  expect(result.current[1]).toEqual([]);
  expect(readLabel.mock.calls.length).toBeLessThan(10);
  const match = renderHook(() =>
    useFieldFetchData({ text: '', fieldProps, defaultKeyWords: 'target' }),
  );
  expect(match.result.current[1][0].options).toHaveLength(1);
});
it('keeps distinct children and option groups', () => {
  const fieldProps = {
    options: [{ children: [{ label: 'a' }], options: [{ label: 'b' }] }],
  };
  const { result } = renderHook(() =>
    useFieldFetchData({ text: '', fieldProps }),
  );
  expect(result.current[1][0].children).toEqual([
    { label: 'a' },
    { label: 'b' },
  ]);
});

it('updates nested form items when business fields shadow built-ins or access fails', () => {
  const item = InlineErrorFormItem({
    name: ['row', 'title'],
    children: <input />,
  });
  const compare = item.props.shouldUpdate;
  const first = { row: { title: 'old', valueOf: 1, toString: 'literal' } };
  expect(compare(first, first)).toBe(false);
  expect(compare(first, { row: { ...first.row } })).toBe(false);
  expect(compare(first, { row: { ...first.row, title: 'changed' } })).toBe(
    true,
  );
  expect(
    compare(first, {
      get row() {
        throw new Error('inaccessible');
      },
    }),
  ).toBe(true);
});

it('preserves missing range endpoints', () => {
  expect(parseValueToDay([null, undefined])).toEqual([null, undefined]);
});
it.each([FieldRangePicker, FieldTimeRangePicker])(
  'opens a partially enabled light range on label click',
  (Picker) => {
    const onOpenChange = vi.fn();
    const view = render(
      <Picker
        text={[]}
        mode="edit"
        label="Range"
        light
        fieldProps={{ disabled: [false, true], onOpenChange }}
        formItemRender={(_value, _props, dom) => dom}
      />,
    );
    fireEvent.click(view.getByText('Range'));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    view.unmount();
    onOpenChange.mockClear();
    const disabled = render(
      <Picker
        text={[]}
        mode="edit"
        label="Range"
        light
        fieldProps={{ disabled: [true, true], onOpenChange }}
      />,
    );
    fireEvent.click(disabled.getByText('Range'));
    expect(onOpenChange).not.toHaveBeenCalled();
  },
);

it('passes a string to the money blur callback', () => {
  const onBlur = vi.fn();
  const view = render(
    <FieldMoney
      text={12}
      mode="edit"
      fieldProps={{ onBlur, value: 12 }}
      formItemRender={(_value, _props, dom) => dom}
    />,
  );
  fireEvent.blur(view.getByRole('spinbutton'));
  expect(onBlur).toHaveBeenCalledWith(expect.any(String));
});

it('falls back to the supplied format for empty time format overrides', () => {
  const view = render(
    <>
      <FieldTimePicker
        text="10:25"
        mode="read"
        format="HH:mm"
        fieldProps={{ format: '' }}
      />
      <FieldTimeRangePicker
        text={['11:30', '12:50']}
        mode="read"
        format="HH:mm"
        fieldProps={{ format: '' }}
      />
    </>,
  );
  expect(view.getByText('10:25')).toBeTruthy();
  expect(view.getByText('11:30 ~ 12:50')).toBeTruthy();
});

it.each([true, false])(
  'passes the configured selection mode to custom editors (light=%s)',
  (light) => {
    const renderEditor = vi.fn(
      (_value: unknown, _props: unknown, dom: React.ReactElement) => dom,
    );
    const view = render(
      <FieldSelect
        light={light}
        text=""
        mode="edit"
        fieldProps={{ mode: 'multiple' }}
        formItemRender={renderEditor}
      />,
    );
    expect(renderEditor.mock.calls.at(-1)?.[1]).toMatchObject({
      mode: 'multiple',
    });
    view.rerender(
      <FieldSelect
        light={light}
        text=""
        mode="edit"
        formItemRender={renderEditor}
      />,
    );
    expect(renderEditor.mock.calls.at(-1)?.[1]).toMatchObject({ mode: 'edit' });
  },
);

it('parses alternate time inputs and displays the first configured format', async () => {
  const format = ['HH:mm', 'HH:mm:ss'];
  const view = render(
    <>
      <ProField
        valueType="time"
        mode="edit"
        fieldProps={{ value: '12:34', format }}
      />
      <ProField
        valueType="timeRange"
        mode="edit"
        fieldProps={{ value: ['11:20', '16:25:59'], format }}
      />
      <FieldTimePicker text="08:15:59" mode="read" fieldProps={{ format }} />
      <FieldTimeRangePicker
        text={['11:30', '14:40:59']}
        mode="read"
        fieldProps={{ format }}
      />
    </>,
  );
  expect(await view.findByDisplayValue('12:34')).toBeTruthy();
  expect(await view.findByDisplayValue('11:20')).toBeTruthy();
  expect(await view.findByDisplayValue('16:25')).toBeTruthy();
  expect(view.getByText('08:15')).toBeTruthy();
  expect(view.getByText('11:30 ~ 14:40')).toBeTruthy();
});

it('matches the complete time input before choosing a display format', () => {
  const format = ['HH:mm', 'HHmm'];
  const view = render(
    <>
      <FieldTimePicker mode="read" text="1234" fieldProps={{ format }} />
      <FieldTimeRangePicker
        mode="read"
        text={['0935', '17:30']}
        fieldProps={{ format }}
      />
    </>,
  );
  expect(view.getByText('12:34')).toBeTruthy();
  expect(view.getByText('09:35 ~ 17:30')).toBeTruthy();
});

it('accepts unpadded time segments only after trying every exact format', () => {
  const format = ['HH:mm', 'HH:mm:ss', 'HHmm'];
  const view = render(
    <>
      <FieldTimePicker mode="read" text="9:35" fieldProps={{ format }} />
      <FieldTimeRangePicker
        mode="read"
        text={['9:05:07', '17:5']}
        fieldProps={{ format }}
      />
      <FieldTimeRangePicker
        mode="read"
        text={['1234', '00:00']}
        fieldProps={{ format }}
      />
    </>,
  );
  expect(view.getByText('09:35')).toBeTruthy();
  expect(view.getByText('09:05 ~ 17:05')).toBeTruthy();
  expect(view.getByText('12:34 ~ 00:00')).toBeTruthy();
});
