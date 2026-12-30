import {
  ProForm,
  ProFormDatePicker,
  ProFormList,
} from '@ant-design/pro-components';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import dayjs from 'dayjs';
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
  });
});
