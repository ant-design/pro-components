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
});
