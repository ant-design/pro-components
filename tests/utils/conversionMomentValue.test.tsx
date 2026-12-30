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
import { conversionMomentValue } from '../../src/utils/conversionMomentValue';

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
});
