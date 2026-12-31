import type { ProFormInstance } from '@ant-design/pro-components';
import {
  ProForm,
  ProFormDatePicker,
  ProFormDateRangePicker,
  ProFormDependency,
  ProFormList,
  ProFormText,
} from '@ant-design/pro-components';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import dayjs from 'dayjs';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  conversionMomentValue,
  isPlainObject,
} from '../../src/utils/conversionMomentValue';

afterEach(() => {
  cleanup();
});

describe('conversionMomentValue nested list paths', () => {
  it('preserves parentKey when formatting dates inside a nested object array', () => {
    const result = conversionMomentValue(
      {
        labels: {
          test: [{ date: dayjs('2024-01-15') }],
        },
      },
      'string',
      {
        labels: {
          test: [{ date: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } }],
        },
      },
      true,
    );

    expect(result).toEqual({
      labels: {
        test: [{ date: '2024-01-15' }],
      },
    });
  });

  it('preserves parentKey across nested arrays of lists', () => {
    const result = conversionMomentValue(
      {
        orders: [
          {
            items: [{ shipMonth: dayjs('2024-06-01') }],
          },
        ],
      },
      'string',
      {
        orders: [
          {
            items: [
              { shipMonth: { valueType: 'dateMonth', dateFormat: 'YYYY-MM' } },
            ],
          },
        ],
      },
      true,
    );

    expect(result).toEqual({
      orders: [
        {
          items: [{ shipMonth: '2024-06' }],
        },
      ],
    });
  });

  it('preserves empty string for transformed fields inside a nested list when omitNil is true', () => {
    const result = conversionMomentValue(
      {
        labels: {
          test: [{ tag: '' }],
        },
      },
      'string',
      {},
      true,
      undefined,
      {
        labels: {
          test: [{ tag: (value: string) => ({ tag: value || null }) }],
        },
      },
    );

    expect(result).toEqual({
      labels: {
        test: [{ tag: '' }],
      },
    });
  });

  it('formats ProFormDatePicker inside ProFormList with an array name path on submit', async () => {
    const onFinish = vi.fn().mockResolvedValue(true);

    render(
      <ProForm onFinish={onFinish}>
        <ProFormList
          name={['labels', 'test']}
          initialValue={[{ date: dayjs('2024-01-15') }]}
        >
          <ProFormDatePicker name="date" />
        </ProFormList>
      </ProForm>,
    );

    fireEvent.click(await screen.findByText('提 交'));

    await waitFor(() => {
      expect(onFinish).toHaveBeenCalled();
    });

    expect(onFinish.mock.calls[0][0]).toEqual({
      labels: {
        test: [{ date: '2024-01-15' }],
      },
    });
  });

  it('formats dates inside nested arrays while preserving full namePath', () => {
    const result = conversionMomentValue(
      {
        labels: {
          test: [[dayjs('2024-01-15')]],
          ranges: [[dayjs('2024-01-15'), dayjs('2024-01-20')]],
          rows: [[{ date: dayjs('2024-01-15') }]],
        },
      },
      'string',
      {
        labels: {
          test: [[{ valueType: 'date', dateFormat: 'YYYY-MM-DD' }]],
          ranges: [{ valueType: 'dateRange', dateFormat: 'YYYY/MM/DD' }],
          rows: [[{ date: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } }]],
        },
      },
      true,
    );

    expect(result).toEqual({
      labels: {
        test: [['2024-01-15']],
        ranges: [['2024/01/15', '2024/01/20']],
        rows: [[{ date: '2024-01-15' }]],
      },
    });

    const topLevelArray = conversionMomentValue(
      [dayjs('2024-01-15')],
      'string',
      { 0: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } },
      true,
    );
    expect(topLevelArray).toEqual(['2024-01-15']);
  });

  it('formats native Date and preserves non-plain objects inside top-level and nested arrays', () => {
    const rawDate = new Date(2024, 0, 15, 12, 0, 0);
    const customMap = new Map([['k', 1]]);

    expect(
      conversionMomentValue(
        [rawDate, customMap],
        'string',
        { 0: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } },
        true,
      ),
    ).toEqual(['2024-01-15', customMap]);

    const keptTopLevel = conversionMomentValue([rawDate], false, {}, true);
    expect(keptTopLevel[0]).toBe(rawDate);

    expect(
      conversionMomentValue(
        {
          labels: {
            test: [[rawDate, customMap]],
          },
        },
        'string',
        {
          labels: {
            test: [[{ valueType: 'date', dateFormat: 'YYYY-MM-DD' }]],
          },
        },
        true,
      ),
    ).toEqual({
      labels: {
        test: [['2024-01-15', customMap]],
      },
    });

    const keptNested = conversionMomentValue(
      {
        labels: {
          test: [[rawDate, customMap]],
        },
      },
      false,
      {},
      true,
    );
    expect(keptNested.labels.test[0][0]).toBe(rawDate);
    expect(keptNested.labels.test[0][1]).toBe(customMap);
  });

  it('recognizes plain objects with own null or string constructor without throwing', () => {
    class CustomClass {}

    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject(Object.create(null))).toBe(true);
    expect(isPlainObject({ constructor: null })).toBe(true);
    expect(isPlainObject({ constructor: 'custom' })).toBe(true);
    expect(
      isPlainObject(Object.assign(Object.create(null), { constructor: null })),
    ).toBe(true);
    expect(isPlainObject(new Date())).toBe(false);
    expect(isPlainObject(new Map())).toBe(false);
    expect(
      isPlainObject(Object.assign(new CustomClass(), { constructor: Object })),
    ).toBe(false);
  });

  it('converts plain row and nested objects with null or string constructor while respecting omitNil', () => {
    const rawDate = new Date(2024, 0, 15, 12, 0, 0);
    const customMap = new Map([['k', 1]]);

    const omittedRows = conversionMomentValue(
      {
        rows: [
          {
            constructor: null,
            empty: undefined,
            date: dayjs('2024-01-15'),
            keep: 'a',
          },
          {
            constructor: 'row-ctor',
            empty: undefined,
            date: dayjs('2024-01-16'),
            keep: 'b',
          },
        ],
        nestedNullCtor: {
          constructor: null,
          empty: undefined,
          keep: 'c',
        },
        nestedStringCtor: {
          constructor: 'obj-ctor',
          empty: undefined,
          keep: 'd',
        },
        mixed: [rawDate, customMap],
      },
      'string',
      {
        rows: [
          { date: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } },
          { date: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } },
        ],
        mixed: [{ valueType: 'date', dateFormat: 'YYYY-MM-DD' }],
      },
      true,
    );

    const expectedRows: Record<string, unknown>[] = [
      { date: '2024-01-15', keep: 'a' },
      { constructor: 'row-ctor', date: '2024-01-16', keep: 'b' },
    ];
    expect(omittedRows).toEqual({
      rows: expectedRows,
      nestedNullCtor: { keep: 'c' },
      nestedStringCtor: { constructor: 'obj-ctor', keep: 'd' },
      mixed: ['2024-01-15', customMap],
    });
    expect(
      Object.prototype.hasOwnProperty.call(omittedRows.rows[0], 'constructor'),
    ).toBe(false);
    expect(
      Object.prototype.hasOwnProperty.call(
        omittedRows.nestedNullCtor,
        'constructor',
      ),
    ).toBe(false);
    expect(omittedRows.mixed[1]).toBe(customMap);

    const preservedRows = conversionMomentValue<Record<string, unknown>[]>(
      [
        { constructor: null, keep: 'a' },
        { constructor: 'row-ctor', keep: 'b' },
      ],
      false,
      {},
      false,
    );

    const expectedPreservedRows: Record<string, unknown>[] = [
      { constructor: null, keep: 'a' },
      { constructor: 'row-ctor', keep: 'b' },
    ];
    expect(preservedRows).toEqual(expectedPreservedRows);

    const omittedEmptyCtor = conversionMomentValue(
      { constructor: '', keep: 'a' },
      'string',
      {},
      true,
      undefined,
      {},
    );
    expect(omittedEmptyCtor).toEqual({ keep: 'a' });
    expect(
      Object.prototype.hasOwnProperty.call(omittedEmptyCtor, 'constructor'),
    ).toBe(false);
  });

  it('preserves numeric parentKey 0 in conversionMomentValue', () => {
    const result = conversionMomentValue(
      { date: dayjs('2024-01-15') },
      'string',
      {
        0: {
          date: { valueType: 'date', dateFormat: 'YYYY-MM-DD' },
        },
      },
      true,
      0,
    );

    expect(result).toEqual({ date: '2024-01-15' });
  });

  it('matches metadata and transforms when reading numeric-index list fields via getFieldFormatValue and getFieldFormatValueObject', async () => {
    interface ListFormValues {
      items: Array<Record<string, unknown>>;
    }
    const formRef = React.createRef<ProFormInstance<ListFormValues>>();

    render(
      <ProForm
        formRef={formRef}
        omitNil={true}
        submitter={false}
        initialValues={{
          items: [
            {
              date: dayjs('2024-01-15'),
              month: dayjs('2024-01-15'),
              shipDate: dayjs('2024-01-15'),
              renamedDate: dayjs('2024-01-15'),
              tag: '',
            },
            {
              date: dayjs('2024-02-20'),
              month: dayjs('2024-06-01'),
              shipDate: dayjs('2024-02-20'),
              renamedDate: dayjs('2024-02-20'),
              tag: '',
            },
          ],
        }}
      >
        <ProFormList name="items">
          <ProFormDatePicker name="date" />
          <ProFormDatePicker.Month name="month" />
          <ProFormDatePicker
            name="shipDate"
            fieldProps={{ format: 'YYYY/MM/DD' }}
            transform={(value: string) => ({
              shipDate: `${value}_submitted`,
            })}
          />
          <ProFormDatePicker
            name="renamedDate"
            transform={(value: string) => ({
              submittedDate: value,
            })}
          />
          <ProFormText
            name="tag"
            transform={(value: string) => ({
              tag: value || 'EMPTY',
            })}
          />
        </ProFormList>
      </ProForm>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
    });

    expect(formRef.current?.getFieldFormatValue?.(['items', 0, 'date'])).toBe(
      '2024-01-15',
    );
    expect(formRef.current?.getFieldFormatValue?.(['items', 1, 'date'])).toBe(
      '2024-02-20',
    );
    expect(formRef.current?.getFieldFormatValue?.(['items', 1, 'month'])).toBe(
      '2024-06',
    );
    expect(
      formRef.current?.getFieldFormatValue?.(['items', 1, 'shipDate']),
    ).toBe('2024/02/20_submitted');
    expect(formRef.current?.getFieldFormatValue?.(['items', 0, 'tag'])).toBe(
      'EMPTY',
    );
    expect(formRef.current?.getFieldFormatValue?.(['items', 1, 'tag'])).toBe(
      'EMPTY',
    );

    expect(
      formRef.current?.getFieldFormatValueObject?.(['items', 0, 'date']),
    ).toEqual({
      items: [{ date: '2024-01-15' }],
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['items', 1, 'date'])
        ?.items[1],
    ).toEqual({
      date: '2024-02-20',
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['items', 1, 'renamedDate'])
        ?.items[1],
    ).toEqual({
      submittedDate: '2024-02-20',
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['items', 1, 'tag'])
        ?.items[1],
    ).toEqual({
      tag: 'EMPTY',
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['items', 1])?.items[1],
    ).toEqual({
      date: '2024-02-20',
      month: '2024-06',
      shipDate: '2024/02/20_submitted',
      submittedDate: '2024-02-20',
      tag: 'EMPTY',
    });
  });

  it('matches metadata and transforms for nested list paths, direct array indices, root numeric key 0, and nested objects on field reads', async () => {
    interface MixedFormValues {
      labels: {
        test: Array<Record<string, unknown>>;
      };
      dates: string[];
      nested: Record<string, unknown>;
      0: Record<string, unknown>;
    }
    const formRef = React.createRef<ProFormInstance<MixedFormValues>>();

    render(
      <ProForm
        formRef={formRef}
        omitNil={true}
        submitter={false}
        initialValues={{
          labels: {
            test: [
              { date: dayjs('2024-01-15'), tag: '' },
              { date: dayjs('2024-02-20'), tag: '' },
            ],
          },
          dates: [dayjs('2024-01-15'), dayjs('2024-02-20')],
          nested: { date: dayjs('2024-03-10'), tag: '' },
          0: { date: dayjs('2024-04-05'), tag: '' },
        }}
      >
        <ProFormList name={['labels', 'test']}>
          <ProFormDatePicker name="date" />
          <ProFormText
            name="tag"
            transform={(value: string) => ({
              tag: value || 'EMPTY',
            })}
          />
        </ProFormList>
        <ProFormDatePicker.Month name={['dates', 0]} />
        <ProFormDatePicker
          name={['dates', 1]}
          fieldProps={{ format: 'YYYY/MM/DD' }}
        />
        <ProFormDatePicker name={['nested', 'date']} />
        <ProFormText
          name={['nested', 'tag']}
          transform={(value: string) => ({
            nestedTag: value || 'EMPTY',
          })}
        />
        <ProFormDatePicker name={[0, 'date']} />
        <ProFormText
          name={[0, 'tag']}
          transform={(value: string) => value || 'EMPTY'}
        />
      </ProForm>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
    });

    // Nested ProFormList with numeric indices
    expect(
      formRef.current?.getFieldFormatValue?.(['labels', 'test', 0, 'date']),
    ).toBe('2024-01-15');
    expect(
      formRef.current?.getFieldFormatValue?.(['labels', 'test', 1, 'date']),
    ).toBe('2024-02-20');
    expect(
      formRef.current?.getFieldFormatValue?.(['labels', 'test', 1, 'tag']),
    ).toBe('EMPTY');
    expect(
      formRef.current?.getFieldFormatValueObject?.([
        'labels',
        'test',
        0,
        'date',
      ]),
    ).toEqual({
      labels: { test: [{ date: '2024-01-15' }] },
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['labels', 'test', 1, 'tag'])
        ?.labels.test[1],
    ).toEqual({ tag: 'EMPTY' });

    // Direct numeric array indices
    expect(formRef.current?.getFieldFormatValue?.(['dates', 0])).toBe(
      '2024-01',
    );
    expect(formRef.current?.getFieldFormatValue?.(['dates', 1])).toBe(
      '2024/02/20',
    );
    expect(formRef.current?.getFieldFormatValueObject?.(['dates', 0])).toEqual({
      dates: ['2024-01'],
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['dates', 1])?.dates[1],
    ).toBe('2024/02/20');

    // Nested plain object path (regular non-array field keeps first-property unwrap)
    expect(formRef.current?.getFieldFormatValue?.('nested')).toBe('2024-03-10');
    expect(formRef.current?.getFieldFormatValue?.(['nested', 'date'])).toBe(
      '2024-03-10',
    );
    expect(
      formRef.current?.getFieldFormatValueObject?.(['nested', 'date']),
    ).toEqual({
      nested: { date: '2024-03-10' },
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['nested', 'tag']),
    ).toEqual({
      nestedTag: 'EMPTY',
    });

    // Root numeric index 0
    expect(formRef.current?.getFieldFormatValue?.([0, 'date'])).toBe(
      '2024-04-05',
    );
    expect(formRef.current?.getFieldFormatValue?.([0, 'tag'])).toBe('EMPTY');
    expect(formRef.current?.getFieldFormatValueObject?.([0, 'date'])).toEqual({
      0: { date: '2024-04-05' },
    });
    expect(formRef.current?.getFieldFormatValueObject?.(0)).toEqual({
      0: { date: '2024-04-05', tag: 'EMPTY' },
    });
  });

  it('passes matched valueType to custom dateFormatter on numeric-index field reads', async () => {
    const formRef = React.createRef<ProFormInstance>();

    render(
      <ProForm
        formRef={formRef}
        submitter={false}
        dateFormatter={(value, valueType) =>
          `${valueType}:${value.format('YYYY-MM')}`
        }
        initialValues={{
          items: [{ month: dayjs('2024-06-01') }],
        }}
      >
        <ProFormList name="items">
          <ProFormDatePicker.Month name="month" />
        </ProFormList>
      </ProForm>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
    });

    expect(formRef.current?.getFieldFormatValue?.(['items', 0, 'month'])).toBe(
      'dateMonth:2024-06',
    );
    expect(
      formRef.current?.getFieldFormatValueObject?.(['items', 0, 'month']),
    ).toEqual({
      items: [{ month: 'dateMonth:2024-06' }],
    });
  });

  it('applies transforms on direct numeric array indices without invoking transforms for sparse slots', async () => {
    interface DirectArrayFormValues {
      dates: string[];
      tags: string[];
      ranges: Array<{ start: string; end: string }>;
    }
    const formRef = React.createRef<ProFormInstance<DirectArrayFormValues>>();
    const transformDate0 = vi.fn((value: string) => `${value}_T0`);
    const transformDate1 = vi.fn((value: string) => `${value}_T1`);
    const transformTag0 = vi.fn((value: string) => value || 'EMPTY');
    const transformRange0 = vi.fn(([start, end]: string[]) => ({
      start,
      end,
    }));

    render(
      <ProForm
        formRef={formRef}
        omitNil={true}
        submitter={false}
        initialValues={{
          dates: [dayjs('2024-01-15'), dayjs('2024-02-20')],
          tags: ['', 'keep'],
          ranges: [[dayjs('2024-01-01'), dayjs('2024-01-10')]],
        }}
      >
        <ProFormDatePicker.Month
          name={['dates', 0]}
          transform={transformDate0}
        />
        <ProFormDatePicker
          name={['dates', 1]}
          fieldProps={{ format: 'YYYY/MM/DD' }}
          transform={transformDate1}
        />
        <ProFormText name={['tags', 0]} transform={transformTag0} />
        <ProFormText name={['tags', 1]} />
        <ProFormDateRangePicker
          name={['ranges', 0]}
          transform={transformRange0}
        />
      </ProForm>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
    });

    // Reading index 1 must not invoke index 0's transform on the sparse slot
    expect(formRef.current?.getFieldFormatValue?.(['dates', 1])).toBe(
      '2024/02/20_T1',
    );
    expect(transformDate0).not.toHaveBeenCalled();
    expect(transformDate1).toHaveBeenCalledTimes(1);

    expect(formRef.current?.getFieldFormatValue?.(['dates', 0])).toBe(
      '2024-01_T0',
    );
    expect(formRef.current?.getFieldFormatValue?.(['tags', 0])).toBe('EMPTY');
    expect(formRef.current?.getFieldFormatValue?.(['ranges', 0])).toEqual({
      start: '2024-01-01',
      end: '2024-01-10',
    });
    expect(
      formRef.current?.getFieldFormatValueObject?.(['ranges', 0])?.ranges[0],
    ).toEqual({
      start: '2024-01-01',
      end: '2024-01-10',
    });
    expect(formRef.current?.getFieldsFormatValue?.()).toEqual({
      dates: ['2024-01_T0', '2024/02/20_T1'],
      tags: ['EMPTY', 'keep'],
      ranges: [{ start: '2024-01-01', end: '2024-01-10' }],
    });
  });

  it('registers valueType and transform for scalar numeric root field name={0} and ProFormList name={0}', async () => {
    const scalarFormRef = React.createRef<ProFormInstance>();

    render(
      <ProForm
        formRef={scalarFormRef}
        omitNil={true}
        submitter={false}
        initialValues={{
          0: dayjs('2024-04-05'),
        }}
      >
        <ProFormDatePicker.Month
          name={0}
          transform={(value: string) => `${value}_T`}
        />
      </ProForm>,
    );

    await waitFor(() => {
      expect(scalarFormRef.current).toBeTruthy();
    });

    expect(scalarFormRef.current?.getFieldFormatValue?.(0)).toBe('2024-04_T');
    expect(scalarFormRef.current?.getFieldFormatValueObject?.(0)).toEqual({
      0: '2024-04_T',
    });
    expect(scalarFormRef.current?.getFieldsFormatValue?.()).toEqual({
      0: '2024-04_T',
    });

    cleanup();

    const listFormRef = React.createRef<ProFormInstance>();
    render(
      <ProForm
        formRef={listFormRef}
        submitter={false}
        initialValues={{
          0: [{ date: dayjs('2024-01-15') }],
        }}
      >
        <ProFormList
          name={0}
          transform={(list: Array<{ date: string }>) => ({
            0: list.map((item) => ({ ...item, marked: true })),
          })}
        >
          <ProFormDatePicker name="date" />
        </ProFormList>
      </ProForm>,
    );

    await waitFor(() => {
      expect(listFormRef.current).toBeTruthy();
    });

    expect(listFormRef.current?.getFieldFormatValueObject?.(0)).toEqual({
      0: [{ date: '2024-01-15', marked: true }],
    });
  });

  it('keeps dayjs intact in getFieldFormatValue when dateFormatter is false', async () => {
    const formRef = React.createRef<ProFormInstance>();

    render(
      <ProForm
        formRef={formRef}
        dateFormatter={false}
        submitter={false}
        initialValues={{
          items: [{ date: dayjs('2024-01-15') }],
        }}
      >
        <ProFormList name="items">
          <ProFormDatePicker name="date" />
        </ProFormList>
      </ProForm>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
    });

    const value = formRef.current?.getFieldFormatValue?.(['items', 0, 'date']);
    expect(dayjs.isDayjs(value)).toBe(true);
    if (dayjs.isDayjs(value)) {
      expect(value.format('YYYY-MM-DD')).toBe('2024-01-15');
    }
  });

  it('formats dates and applies transforms inside ProFormDependency within ProFormList', async () => {
    const formRef = React.createRef<ProFormInstance>();

    render(
      <ProForm
        formRef={formRef}
        submitter={false}
        initialValues={{
          items: [
            { month: dayjs('2024-06-01'), tag: '' },
            { month: dayjs('2024-07-01'), tag: '' },
          ],
        }}
      >
        <ProFormList name="items">
          <ProFormDatePicker.Month name="month" />
          <ProFormText
            name="tag"
            transform={(value: string) => ({ tag: value || 'EMPTY' })}
          />
          <ProFormDependency name={['month', 'tag']}>
            {({ month, tag }) => (
              <div data-testid="dep-val">{`${month}|${tag}`}</div>
            )}
          </ProFormDependency>
        </ProFormList>
      </ProForm>,
    );

    await waitFor(() => {
      expect(formRef.current).toBeTruthy();
    });

    act(() => {
      formRef.current?.setFieldValue(
        ['items', 0, 'month'],
        dayjs('2024-08-01'),
      );
      formRef.current?.setFieldValue(
        ['items', 1, 'month'],
        dayjs('2024-09-01'),
      );
    });

    await waitFor(() => {
      const nodes = screen.getAllByTestId('dep-val');
      expect(nodes.map((node) => node.textContent)).toEqual([
        '2024-08|EMPTY',
        '2024-09|EMPTY',
      ]);
    });
  });

  it('preserves top-level non-plain objects and ignores nested metadata objects named valueType or dateFormat', () => {
    const customMap = new Map([['a', 1]]);
    expect(conversionMomentValue(customMap, 'string', {})).toBe(customMap);

    const rawDay = dayjs('2024-01-15');
    expect(conversionMomentValue(rawDay, false, {})).toBe(rawDay);

    expect(
      conversionMomentValue(
        {
          config: [dayjs('2024-01-15')],
        },
        'string',
        {
          config: {
            dateFormat: { valueType: 'text', dateFormat: undefined },
          },
        },
        true,
      ),
    ).toEqual({
      config: ['2024-01-15 00:00:00'],
    });

    const seenTypes: unknown[] = [];
    expect(
      conversionMomentValue(
        {
          config: [dayjs('2024-01-15')],
        },
        (val, vt) => {
          seenTypes.push(vt);
          return val.format('YYYY-MM-DD');
        },
        {
          config: {
            valueType: { valueType: 'text', dateFormat: undefined },
          },
        },
        true,
      ),
    ).toEqual({
      config: ['2024-01-15'],
    });
    expect(seenTypes).toEqual(['text']);
  });

  it('handles primitives, Blob, serialized dayjs-like array items, dateFormat-only descriptors, and parentKey on top-level arrays', () => {
    const blob = new Blob(['hello']);
    expect(conversionMomentValue('raw', 'string', {})).toBe('raw');
    expect(conversionMomentValue(null, 'string', {})).toBeNull();
    expect(conversionMomentValue(blob, 'string', {})).toBe(blob);

    // Serialized dayjs-like objects inside arrays (with and without explicit dateFormat)
    const serializedDate = {
      $d: new Date(2024, 0, 15, 0, 0, 0),
      $isDayjsObject: true,
    };
    expect(
      conversionMomentValue(
        {
          formatted: [serializedDate],
          fallback: [serializedDate],
          serializedField: serializedDate,
        },
        'string',
        {
          formatted: { dateFormat: 'YYYY/MM/DD' },
          serializedField: { valueType: 'date', dateFormat: 'YYYY-MM-DD' },
        },
        true,
      ),
    ).toEqual({
      formatted: ['2024/01/15'],
      fallback: ['2024-01-15 00:00:00'],
      serializedField: '2024-01-15',
    });

    // Top-level array with parentKey (both matched descriptor and unmatched fallback)
    expect(
      conversionMomentValue(
        [dayjs('2024-01-15')],
        'string',
        {
          dates: { valueType: 'date', dateFormat: 'YYYY/MM/DD' },
        },
        true,
        'dates',
      ),
    ).toEqual(['2024/01/15']);

    expect(
      conversionMomentValue(
        [dayjs('2024-01-15')],
        'string',
        {},
        true,
        'missing',
      ),
    ).toEqual(['2024-01-15 00:00:00']);

    // Default dateFormatter fallback when undefined is passed at runtime
    expect(
      conversionMomentValue(
        { date: dayjs('2024-01-15') },
        undefined as unknown as 'string',
        { date: { valueType: 'date', dateFormat: 'YYYY-MM-DD' } },
        true,
      ),
    ).toEqual({ date: '2024-01-15' });
  });

  it('preserves own __proto__ property without mutating prototype in top-level and 2D arrays', () => {
    const topLevelRows = JSON.parse(
      '[{"__proto__":{"keep":"yes"},"name":"ann"}]',
    ) as Record<string, unknown>[];
    const topLevelResult = conversionMomentValue(
      topLevelRows,
      false,
      {},
      false,
    );

    expect(Object.getPrototypeOf(topLevelResult[0])).toBe(Object.prototype);
    expect(
      Object.prototype.hasOwnProperty.call(topLevelResult[0], '__proto__'),
    ).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(topLevelResult[0], '__proto__')?.value,
    ).toEqual({ keep: 'yes' });
    expect('keep' in topLevelResult[0]).toBe(false);
    expect(JSON.stringify(topLevelResult)).toBe(
      '[{"__proto__":{"keep":"yes"},"name":"ann"}]',
    );

    const nestedMatrix = JSON.parse(
      '{"matrix":[[{"__proto__":{"keep":"yes"},"name":"ann"}]]}',
    ) as { matrix: Record<string, unknown>[][] };
    const nestedResult = conversionMomentValue(nestedMatrix, false, {}, false);
    const nestedRow = nestedResult.matrix[0][0];

    expect(Object.getPrototypeOf(nestedRow)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(nestedRow, '__proto__')).toBe(
      true,
    );
    expect(
      Object.getOwnPropertyDescriptor(nestedRow, '__proto__')?.value,
    ).toEqual({ keep: 'yes' });
    expect('keep' in nestedRow).toBe(false);
    expect(JSON.stringify(nestedResult)).toBe(
      '{"matrix":[[{"__proto__":{"keep":"yes"},"name":"ann"}]]}',
    );
  });
});
