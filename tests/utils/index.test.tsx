import { CodeFilled } from '@ant-design/icons';
import {
  conversionSubmitValue,
  dateArrayFormatter,
  DropdownFooter,
  isNil as exportedIsNil,
  InlineErrorFormItem,
  isDeepEqualReact,
  isDropdownValueType,
  isUrl,
  LabelIconTip,
  lighten,
  merge,
  nanoid,
  parseValueToDay,
  pickProProps,
  setAlpha,
  stringify,
  transformKeySubmitValue,
  useDebounceFn,
  useDebounceValue,
} from '@ant-design/pro-components';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { ConfigProvider, Form, Input, InputNumber } from 'antd';
import frFR from 'antd/locale/fr_FR';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { isNil } from 'es-toolkit/predicate';
import React, { act, useEffect, useState } from 'react';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

afterEach(() => {
  cleanup();
  // 保持假定时器，除非特定测试需要真实定时器
});

describe('utils', () => {
  beforeAll(() => vi.useFakeTimers());
  afterAll(() => vi.useRealTimers());

  it('resolves localized footer labels and renders a custom footer once', () => {
    const footerRender = vi.fn(() => <span>Custom footer</span>);
    const view = render(
      <ConfigProvider locale={frFR}>
        <DropdownFooter onClear={vi.fn()} />
      </ConfigProvider>,
    );
    expect(view.getByText('Effacer')).toBeTruthy();
    expect(view.getByText('Confirmer')).toBeTruthy();
    view.rerender(<DropdownFooter footerRender={footerRender} />);
    expect(view.getByText('Custom footer')).toBeTruthy();
    expect(footerRender).toHaveBeenCalledTimes(1);
    view.rerender(<DropdownFooter footerRender={false} />);
    expect(view.container.firstChild).toBeNull();
  });

  it('lighten', () => {
    const color = lighten('#000', 50);
    expect(color).toBe('#808080');
  });

  it('setAlpha', () => {
    const color = setAlpha('#fff', 0.5);
    expect(color).toBe('rgba(255, 255, 255, 0.5)');
  });

  it('📅 useDebounceValue', async () => {
    const App = (props: { deps: string[] }) => {
      const value = useDebounceValue(props.deps?.[0], 200, props.deps);

      return <>{value}</>;
    };

    const html = render(<App deps={['name']} />);

    await html.findByText('name');

    expect(html.baseElement?.textContent).toEqual('name');

    act(() => {
      html.rerender(<App deps={['string']} />);
    });

    await html.findByText('name');

    expect(html.baseElement?.textContent).toEqual('name');

    await html.findByText('string');

    await waitFor(() => {
      expect(html.baseElement?.textContent).toEqual('string');
    });
  });

  it('📅 dateArrayFormatter', async () => {
    const dateArrayString = dateArrayFormatter(
      [dayjs('2020-01-01'), dayjs('2020-01-01')],
      ['YYYY-MM-DD HH:mm:ss', 'YYYY-MM-DD'],
    );

    expect(dateArrayString).toEqual('2020-01-01 00:00:00 ~ 2020-01-01');
  });
  it('📅 dateArrayFormatter support function', async () => {
    const dateArrayString = dateArrayFormatter(
      [dayjs('2020-01-01'), dayjs('2020-01-01')],
      ['YYYY-MM-DD HH:mm:ss', (value: Dayjs) => value.format('YYYY-MM')],
    );

    expect(dateArrayString).toEqual('2020-01-01 00:00:00 ~ 2020-01');
  });

  it('📅 dateArrayFormatter support moment function', async () => {
    const dateArrayString = dateArrayFormatter(
      [dayjs('2020-01-01'), dayjs('2020-01-01')],
      ['YYYY-MM-DD HH:mm:ss', (value: Dayjs) => value.format('YYYY-MM')],
    );

    expect(dateArrayString).toEqual('2020-01-01 00:00:00 ~ 2020-01');
  });

  it('📅 useDebounceValue without deps', async () => {
    const App = (props: { deps: string[] }) => {
      const [, forceUpdate] = useState([]);
      const value = useDebounceValue(props.deps?.[0]);

      useEffect(() => {
        setTimeout(() => {
          forceUpdate([]);
        }, 1000);
      }, []);

      return <>{value}</>;
    };

    const html = render(<App deps={['name']} />);

    await html.findByText('name');

    expect(html.baseElement?.textContent).toEqual('name');

    act(() => {
      html.rerender(<App deps={['string']} />);
    });

    await html.findByText('name');

    expect(html.baseElement?.textContent).toEqual('name');

    await act(() => {
      return vi.runAllTimers();
    });

    await waitFor(() => {
      expect(html.baseElement?.textContent).toEqual('string');
    });
  });

  it('📅 useDebounceFn', async () => {
    pickProProps({
      fieldProps: {
        name: 'string',
      },
    });

    const fn = vi.fn();
    const App = ({ wait }: { wait?: number }) => {
      const fetchData = useDebounceFn(async () => fn(), wait);
      useEffect(() => {
        fetchData.run();
      }, []);
      return (
        <div
          id="test"
          onClick={() => {
            fetchData.run();
            fetchData.run();
          }}
        >
          test
        </div>
      );
    };
    const html = render(<App />);

    await html.findByText('test');

    expect(fn).toHaveBeenCalledTimes(1);

    // wait === undefined
    act(() => {
      html.baseElement.querySelector<HTMLDivElement>('#test')?.click();
    });

    expect(fn).toHaveBeenCalledTimes(3);

    act(() => {
      html.rerender(<App wait={80} />);
    });

    act(() => {
      html.baseElement.querySelector<HTMLDivElement>('#test')?.click();
    });

    await html.findByText('test');

    await waitFor(() => {
      expect(fn).toHaveBeenCalledTimes(4);
    });

    act(() => {
      html.baseElement.querySelector<HTMLDivElement>('#test')?.click();
    });

    await waitFor(() => {
      expect(fn).toHaveBeenCalledTimes(5);
    });

    html.unmount();

    expect(fn).toHaveBeenCalledTimes(5);
  });

  it('📅 useDebounceFn execution has errors', async () => {
    pickProProps({
      fieldProps: {
        name: 'string',
      },
    });

    const error = new Error('debounce error');
    const catchFn = vi.fn();
    const App = ({ wait }: { wait?: number }) => {
      const fetchData = useDebounceFn(async () => {
        throw error;
      }, wait);

      useEffect(() => {
        fetchData.run().catch(catchFn);
      }, []);
      return <div />;
    };

    render(<App />);

    await waitFor(() => {
      expect(catchFn).toHaveBeenCalledWith(error);
    });
  });

  it('📅 conversionSubmitValue nil', async () => {
    const html = conversionSubmitValue(
      {
        name: 'qixian',
        money: null,
      },
      'string',
      {
        name: 'text',
        money: 'text',
      },
      true,
    );
    expect(html.money === undefined).toBeTruthy();
  });

  it('📅 merge values not change null', () => {
    const html = merge<{
      status: null;
    }>({}, { status: null });
    expect(html.status).toEqual(null);
  });

  it('📅 merge keeps Date and dayjs instances intact', () => {
    const date = new Date(86400000);
    const day = dayjs('2024-02-02');
    const html = merge<{
      createdAt: dayjs.Dayjs;
      at: Date;
    }>(
      {},
      { createdAt: dayjs('2024-01-01'), at: new Date(0) },
      { createdAt: day, at: date },
    );
    expect(html.createdAt).toBe(day);
    expect(html.createdAt.format('YYYY-MM-DD')).toBe('2024-02-02');
    expect(html.at).toBe(date);
    expect(html.at.getTime()).toBe(86400000);
  });

  it('📅 merge does not spread class instances into plain objects', () => {
    const map = new Map([['a', 1]]);
    const html = merge<{
      value: Map<string, number>;
      plain: Record<string, unknown>;
    }>(
      {},
      { value: { a: 1 }, plain: dayjs('2024-01-01') },
      { value: map, plain: { a: 1 } },
    );
    expect(html.value).toBe(map);
    expect(html.plain).toEqual({ a: 1 });
  });

  it('📅 merge still merges plain objects and replaces arrays', () => {
    const html = merge<Record<string, unknown>>(
      {},
      { nested: { a: 1, b: 2 }, list: [1, 2], bare: Object.create(null) },
      { nested: { b: 3, c: 4 }, list: [3], bare: { a: 1 } },
    );
    expect(html.nested).toEqual({ a: 1, b: 3, c: 4 });
    expect(html.list).toEqual([3]);
    expect(html.bare).toEqual({ a: 1 });
  });

  it('📅 conversionSubmitValue string', async () => {
    const html = conversionSubmitValue(
      {
        dataTime: dayjs('2019-11-16 12:50:26'),
        time: dayjs('2019-11-16 12:50:26'),
        name: 'qixian',
        money: 20,
        dateTimeRange: [
          dayjs('2019-11-16 12:50:26'),
          dayjs('2019-11-16 12:50:26'),
        ],
        dateRange: [dayjs('2019-11-16 12:50:26'), dayjs('2019-11-16 12:50:26')],
        timeRange: [dayjs('2019-11-16 12:50:26'), dayjs('2019-11-16 12:50:26')],
        timeRange2: [
          dayjs('2019-11-16 12:50:26'),
          dayjs('2019-11-16 12:50:26'),
        ],
        dateQuarter: dayjs('2019-11-16 12:50:26'),
      },
      'string',
      {
        dataTime: 'dataTime',
        time: 'time',
        name: 'text',
        dateRange: 'dateRange',
        timeRange: 'timeRange',
        dateQuarter: 'dateQuarter',
      },
    );
    expect(html.dataTime?.format('YYYY-MM-DD HH:mm:ss')).toBe(
      '2019-11-16 12:50:26',
    );
    expect(html.time).toBe('12:50:26');
    expect(html.name).toBe('qixian');
    expect(html.money).toBe(20);
    expect(html.dateTimeRange.join(',')).toBe(
      '2019-11-16 12:50:26,2019-11-16 12:50:26',
    );
    expect(html.dateRange.join(',')).toBe('2019-11-16,2019-11-16');
    expect(html.timeRange2.join(',')).toBe(
      '2019-11-16 12:50:26,2019-11-16 12:50:26',
    );
    expect(html.dateQuarter).toBe('2019-Q4');
  });

  it('📅 conversionSubmitValue string', async () => {
    const html = conversionSubmitValue(
      {
        dataTime: dayjs('2019-11-16 12:50:26'),
        time: dayjs('2019-11-16 12:50:26'),
      },
      'string',
      {
        dataTime: {
          valueType: 'dataTime',
          dateFormat: 'YY-MM',
        },
        time: 'time',
      },
    );
    expect(html.dataTime).toBe('19-11');
    expect(html.time).toBe('12:50:26');
  });

  it('📅 conversionSubmitValue namePath string', async () => {
    const html = conversionSubmitValue(
      {
        date: {
          dataTime: dayjs('2019-11-16 12:50:26'),
          dateTimeRange: [
            dayjs('2019-11-16 12:50:26'),
            dayjs('2019-11-16 12:50:26'),
          ],
          dateRange: [
            dayjs('2019-11-16 12:50:26'),
            dayjs('2019-11-16 12:50:26'),
          ],
          timeRange: [
            dayjs('2019-11-16 12:50:26'),
            dayjs('2019-11-16 12:50:26'),
          ],
          timeRange2: [
            dayjs('2019-11-16 12:50:26'),
            dayjs('2019-11-16 12:50:26'),
          ],
        },
      },
      'string',
      {
        date: {
          dateTimeRange: 'dateTimeRange',
          dateRange: 'dateRange',
          timeRange: 'timeRange',
          dataTime: 'dateTime',
          timeRange2: 'dateTimeRange',
        },
      },
    );
    expect(html.date.dataTime).toBe('2019-11-16 12:50:26');
    expect(html.date.dateTimeRange.join(',')).toBe(
      '2019-11-16 12:50:26,2019-11-16 12:50:26',
    );
    expect(html.date.dateRange.join(',')).toBe('2019-11-16,2019-11-16');
    expect(html.date.timeRange2.join(',')).toBe(
      '2019-11-16 12:50:26,2019-11-16 12:50:26',
    );
  });

  it('📅 conversionSubmitValue number', async () => {
    const html = conversionSubmitValue(
      {
        dataTime: dayjs('2019-11-16 12:50:26'),
        time: dayjs('2019-11-16 12:50:26'),
        name: 'qixian',
        money: 20,
        dateTimeRange: [
          dayjs('2019-11-16 12:50:26'),
          dayjs('2019-11-16 12:50:26'),
        ],
        dateRange: [dayjs('2019-11-16 12:50:26'), dayjs('2019-11-16 12:50:26')],
        timeRange: [dayjs('2019-11-16 12:50:26'), dayjs('2019-11-16 12:50:26')],
        timeRange2: [
          dayjs('2019-11-16 12:50:26'),
          dayjs('2019-11-16 12:50:26'),
        ],
      },
      'number',
      {
        dateTime: 'dataTime',
        time: 'time',
        name: 'text',
        dateRange: 'dateRange',
        timeRange: 'timeRange',
      },
    );
    expect(html.dataTime).toBe(1573908626000);
    expect(html.time).toBe(1573908626000);
    expect(html.name).toBe('qixian');
    expect(html.money).toBe(20);
    expect(html.dateTimeRange.join(',')).toBe('1573908626000,1573908626000');
    expect(html.dateRange.join(',')).toBe('1573908626000,1573908626000');
    expect(html.timeRange2.join(',')).toBe('1573908626000,1573908626000');
  });

  it('📅 conversionSubmitValue dayjs', async () => {
    const html = conversionSubmitValue(
      {
        dataTime: dayjs('2019-11-16 12:50:26'),
        time: dayjs('2019-11-16 12:50:26'),
        name: 'qixian',
        money: 20,
        dateTimeRange: [
          dayjs('2019-11-16 12:50:26'),
          dayjs('2019-11-16 12:50:26'),
        ],
        dateRange: [dayjs('2019-11-16 12:50:26'), dayjs('2019-11-16 12:50:26')],
        timeRange: [dayjs('2019-11-16 12:50:26'), dayjs('2019-11-16 12:50:26')],
        timeRange2: [
          dayjs('2019-11-16 12:50:26'),
          dayjs('2019-11-16 12:50:26'),
        ],
      },
      false,
      {
        dateTime: 'dataTime',
        time: 'time',
        name: 'text',
        dateRange: 'dateRange',
        timeRange: 'timeRange',
      },
    );
    expect(html.dataTime.valueOf()).toBe(1573908626000);
    expect(html.time.valueOf()).toBe(1573908626000);
    expect(html.name).toBe('qixian');
    expect(html.money).toBe(20);

    expect(html.dateTimeRange.map((item) => item.valueOf()).join(',')).toBe(
      '1573908626000,1573908626000',
    );
    expect(html.dateTimeRange.map((item) => item.valueOf()).join(',')).toBe(
      '1573908626000,1573908626000',
    );
    expect(html.dateTimeRange.map((item) => item.valueOf()).join(',')).toBe(
      '1573908626000,1573908626000',
    );
  });

  it('📅 parseValueToMoment dayjs', async () => {
    const html = parseValueToDay(
      ['2019-11-16 12:50:26', '2019-11-16 12:50:26'],
      'YYYY-MM-DD',
    );
    expect((html as Dayjs[]).map((item) => item.valueOf()).join(',')).toBe(
      '1573862400000,1573862400000',
    );
  });

  it('📅 parseValueToMoment moment to dayjs', async () => {
    const html = parseValueToDay(
      [dayjs(1573862400000), dayjs(1573862400000)],
      'YYYY-MM-DD',
    );
    expect((html as Dayjs[]).map((item) => item.valueOf()).join(',')).toBe(
      '1573862400000,1573862400000',
    );
  });

  it('📅 DropdownFooter click', async () => {
    const html = render(
      <DropdownFooter>
        <Input id="test" />
      </DropdownFooter>,
    );
    act(() => {
      html.baseElement
        .querySelector<HTMLDivElement>('.ant-pro-core-dropdown-footer')
        ?.click();
    });
    expect(
      !!html.baseElement.querySelector<HTMLDivElement>(
        '.ant-pro-core-dropdown-footer',
      ),
    ).toBeTruthy();
  });

  it('📅 InlineErrorFormItem onValuesChange', async () => {
    const ruleMessage = {
      required: '必填项',
      min: '最小长度为12',
      numberRequired: '必须包含数字',
      alphaRequired: '必须包含字母',
    };
    const html = render(
      <Form>
        <span>text</span>
        <InlineErrorFormItem
          errorType="popover"
          rules={[
            {
              required: true,
              message: ruleMessage.required,
            },
            {
              min: 12,
              message: ruleMessage.min,
            },
            {
              message: ruleMessage.numberRequired,
              pattern: /[0-9]/,
            },
            {
              message: ruleMessage.alphaRequired,
              pattern: /[a-zA-Z]/,
            },
          ]}
          popoverProps={{ trigger: 'focus' }}
          name="title"
        >
          <Input id="test" role="test_input" />
        </InlineErrorFormItem>
      </Form>,
    );

    await html.findByText('text');

    await act(async () => {
      (await html.findByRole('test_input')).focus();
    });

    await waitFor(() => {
      expect(!!html.baseElement.querySelector('div.ant-popover')).toBeFalsy();
    });

    await act(async () => {
      const dom = await html.findByRole('test_input');
      fireEvent.change(dom!, {
        target: {
          value: '1',
        },
      });
    });

    await waitFor(
      () => {
        expect(
          !!html.baseElement.querySelector('div.ant-popover'),
        ).toBeTruthy();
      },
      { timeout: 3000 },
    );

    // Wait for popover content to be rendered
    await waitFor(
      () => {
        const popoverContent = html.baseElement.querySelector(
          'div.ant-popover .ant-popover-content',
        );
        expect(!!popoverContent).toBeTruthy();
      },
      { timeout: 3000 },
    );

    // Check for error messages - structure may vary in Ant Design v6
    const popoverContent = html.baseElement.querySelector(
      'div.ant-popover .ant-popover-content',
    );

    // Try to find error messages with various possible selectors
    const errorSelectors = [
      'div.ant-popover .ant-popover-content div.ant-form-item-explain-error',
      'div.ant-popover .ant-popover-content .ant-form-item-explain-error',
      'div.ant-popover .ant-popover-content [class*="ant-form-item-explain"]',
      'div.ant-popover .ant-popover-content li',
      'div.ant-popover .ant-popover-content',
    ];

    let li: NodeListOf<Element> | null = null;
    for (const selector of errorSelectors) {
      li = html.baseElement.querySelectorAll(selector);
      if (li.length > 0) break;
    }

    // Verify that error content exists (structure may have changed in v6)
    if (li && li.length > 0) {
      const errorText = Array.from(li)
        .map((el) => el.textContent)
        .join(' ');
      expect(errorText).toContain(ruleMessage.min);
      expect(errorText).toContain(ruleMessage.alphaRequired);
    } else {
      // If no specific error elements found, at least verify popover content has text
      const popoverText = popoverContent?.textContent || '';
      expect(popoverText.length > 0).toBeTruthy();
    }
    await act(async () => {
      const dom = await html.findByRole('test_input');
      fireEvent.change(dom!, {
        target: {
          value: '12345678901AB',
        },
      });
    });

    await waitFor(() => {
      return html.findAllByDisplayValue('12345678901AB');
    });

    await act(async () => {
      const dom = await html.findByRole('test_input');
      fireEvent.change(dom!, {
        target: {
          value: '.',
        },
      });
    });
    await waitFor(() => {
      expect(
        html.baseElement.querySelectorAll('div.ant-popover.ant-popover-hidden')
          .length > 0,
      ).toBeFalsy();
    });

    await act(async () => {
      const dom = await html.findByRole('test_input');
      fireEvent.change(dom!, {
        target: {
          value: '',
        },
      });
    });
  });

  it('📅 InlineErrorFormItem shows popover for warningOnly validation', async () => {
    const warningMessage = 'warning text';
    const html = render(
      <Form>
        <InlineErrorFormItem
          errorType="popover"
          rules={[
            {
              warningOnly: true,
              validator(_, value) {
                if (value === 0 || value === '0') {
                  return Promise.reject(new Error(warningMessage));
                }
                return Promise.resolve();
              },
            },
          ]}
          popoverProps={{ trigger: ['click', 'focus'] }}
          name="count"
        >
          <Input id="warning_test" role="warning_test_input" type="number" />
        </InlineErrorFormItem>
      </Form>,
    );

    await html.findByRole('warning_test_input');

    await act(async () => {
      const dom = await html.findByRole('warning_test_input');
      fireEvent.change(dom!, {
        target: { value: '0' },
      });
    });

    await act(async () => {
      (await html.findByRole('warning_test_input')).focus();
    });

    await waitFor(
      () => {
        const popoverContent = html.baseElement.querySelector(
          'div.ant-popover .ant-popover-content',
        );
        expect(!!popoverContent).toBeTruthy();
        const warningEl = html.baseElement.querySelector(
          'div.ant-popover .ant-form-item-explain-warning',
        );
        expect(!!warningEl).toBeTruthy();
        expect(warningEl?.textContent).toContain(warningMessage);
      },
      { timeout: 3000 },
    );
  });

  it('🐛 #9473 keeps digit validation errors visible when its value becomes invalid', async () => {
    const html = render(
      <Form initialValues={{ count: 1 }}>
        <InlineErrorFormItem
          errorType="popover"
          name="count"
          rules={[{ max: 1, type: 'number', message: 'maximum is one' }]}
          popoverProps={{ trigger: 'focus' }}
        >
          <InputNumber />
        </InlineErrorFormItem>
      </Form>,
    );

    const input = await html.findByRole('spinbutton');
    input.focus();
    fireEvent.change(input, {
      target: { value: '2' },
    });

    await waitFor(() => {
      expect(html.baseElement.textContent).toContain('maximum is one');
    });
  });

  it('📅 transformKeySubmitValue return string', async () => {
    const html = await transformKeySubmitValue(
      {
        dataTime: '2019-11-16 12:50:26',
        time: '2019-11-16 12:50:26',
        name: 'qixian',
        money: 20,
        dateTimeRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
        dateRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
        dateRange2: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
      },
      {
        dataTime: (value) => ({ 'new-dataTime': value }),
        time: (value) => ({ 'new-time': value }),
        name: () => 'new-name',
        money: (value) => ({ 'new-money': value }),
        dateRange2: () => 'dateRange',
      },
    );
    const htmlKeys = Object.keys(html).sort();
    expect(htmlKeys).toEqual(
      [
        'new-dataTime',
        'new-time',
        'dateRange2',
        'name',
        'new-money',
        'dateTimeRange',
        'dateRange',
      ].sort(),
    );
    expect(htmlKeys).not.toEqual(
      [
        'dataTime',
        'time',
        'new-name',
        'dateRange2',
        'money',
        'dateTimeRange',
        'dateRange',
      ].sort(),
    );
    expect((html as Record<string, unknown>)['new-dataTime']).toBe(
      '2019-11-16 12:50:26',
    );
    expect((html as Record<string, unknown>)['new-time']).toBe(
      '2019-11-16 12:50:26',
    );
    expect(html.name).toBe('new-name');
    expect((html as Record<string, unknown>)['new-money']).toBe(20);
    expect(html.dateTimeRange.join(',')).toBe(
      '2019-11-16 12:50:26,2019-11-16 12:55:26',
    );
    expect(html.dateRange.join(',')).toBe(
      '2019-11-16 12:50:26,2019-11-16 12:55:26',
    );
  });

  it('📅 transformKeySubmitValue will return file', async () => {
    const html = await transformKeySubmitValue(false, {
      dataTime: () => 'new-dataTime',
      time: () => 'new-time',
      name: () => 'new-name',
      money: () => 'new-money',
    });
    expect(html).toBe(false);
  });

  it('📅 transformKeySubmitValue return object', async () => {
    const html = await transformKeySubmitValue(
      {
        dataTime: '2019-11-16 12:50:26',
        time: '2019-11-16 12:50:26',
        name: 'qixian',
        money: 20,
        test: {
          name: 'test',
        },
        dateTimeRange: {
          time: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
        },
        dateRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
      },
      {
        dateTimeRange: {
          time: (value: string[]) => ({
            dateTimeRange1: value[0],
            dateTimeRange2: value[1],
          }),
        },
        dateRange: (value: string[]) => ({
          dateRange1: value[0],
          dateRange2: value[1],
        }),
      },
    );
    const htmlKeys = Object.keys(html).sort();
    expect(htmlKeys).toEqual(
      [
        'dateTimeRange1',
        'dateTimeRange2',
        'dateRange1',
        'dateRange2',
        'dataTime',
        'time',
        'name',
        'test',
        'money',
      ].sort(),
    );

    expect(htmlKeys).not.toEqual(
      [
        'dataTime',
        'time',
        'name',
        'money',
        'dateTimeRange',
        'dateRange',
      ].sort(),
    );
    expect(html.dataTime).toBe('2019-11-16 12:50:26');
    expect(html.time).toBe('2019-11-16 12:50:26');
    expect(html.name).toBe('qixian');
    expect(html.money).toBe(20);
    expect((html as Record<string, unknown>).dateTimeRange1).toBe(
      '2019-11-16 12:50:26',
    );
    expect((html as Record<string, unknown>).dateTimeRange2).toBe(
      '2019-11-16 12:55:26',
    );
    expect((html as Record<string, unknown>).dateRange1).toBe(
      '2019-11-16 12:50:26',
    );
    expect((html as Record<string, unknown>).dateRange2).toBe(
      '2019-11-16 12:55:26',
    );
  });

  it('📅 transformKeySubmitValue return nest object', async () => {
    const html = await transformKeySubmitValue(
      {
        d: new Map(),
        e: new Set(),
        f: document.createElement('div'),
        c: new RegExp('/'),
        g: React.createElement('a', {}),
        a: {
          b: {
            name: 'test',
          },
        },
      },
      {
        a: {
          b: {
            name: (e: string) => ({
              a: {
                b: {
                  name: `qixian_${e}`,
                },
              },
            }),
          },
        },
      },
    );
    expect(html.a.b.name).toBe('qixian_test');
  });

  it('📅 transformKeySubmitValue for array', async () => {
    const html = await transformKeySubmitValue(
      [
        {
          name: 1,
        },
        {
          name: 2,
        },
        {
          f: [1, 2, 4],
        },
      ],
      {
        1: {
          name: (e: string) => {
            return {
              name: 2,
              name2: `qixian_${e}`,
            };
          },
        },
      },
    );
    console.log(html);
    //@ts-expect-error
    expect(html[1].name2).toBe('qixian_2');
  });

  it('📅 transformKeySubmitValue ignore empty transform', async () => {
    const dataIn = {
      dataTime: '2019-11-16 12:50:26',
      time: '2019-11-16 12:50:26',
      name: 'qixian',
      money: 20,
      dateTimeRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
      dateRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
    };
    const html = await transformKeySubmitValue(dataIn, {
      dataTime: undefined,
      time: undefined,
    });
    expect(html).toBe(dataIn);
  });

  it('📅 transformKeySubmitValue ignore React element', async () => {
    const labelInValue = { label: <div>test</div>, value: 'LABEL' };
    const dataIn = {
      dataTime: '2019-11-16 12:50:26',
      time: '2019-11-16 12:50:26',
      tag: labelInValue,
      money: 20,
      dateTimeRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
      dateRange: ['2019-11-16 12:50:26', '2019-11-16 12:55:26'],
    };
    const html = await transformKeySubmitValue(dataIn, {
      dataTime: (value) => {
        return {
          'new-dataTime': value,
        };
      },
      time: undefined,
    });
    expect((html as Record<string, unknown>)['new-dataTime']).toBe(
      '2019-11-16 12:50:26',
    );
    expect(html.tag).not.toBe(labelInValue);
    // React 元素被序列化后的结构比较
    expect(html.tag.label.type).toBe('div');
    expect(html.tag.label.props.children).toBe('test');
  });

  it('📅 transformKeySubmitValue ignore Blob', async () => {
    const file = new Blob(['foo'], { type: 'application/octet-stream' });
    const dataIn = {
      dataTime: '2019-11-16 12:50:26',
      time: '2019-11-16 12:50:26',
      file,
      files: [file],
    };
    const html = await transformKeySubmitValue(dataIn, {
      dataTime: (value) => {
        return {
          'new-dataTime': value,
        };
      },
      time: undefined,
    });
    expect((html as Record<string, unknown>)['new-dataTime']).toBe(
      '2019-11-16 12:50:26',
    );

    // Blob 对象被序列化，只保留类型信息
    expect(html.file.type).toBe('application/octet-stream');
    expect(html.files[0].type).toBe('application/octet-stream');
  });

  it('📅 transformKeySubmitValue ignore null', async () => {
    const dataIn = {
      dataTime: '2019-11-16 12:50:26',
      time: '2019-11-16 12:50:26',
      file: null,
    };
    const html = await transformKeySubmitValue(dataIn, {
      dataTime: (value) => {
        return {
          'new-dataTime': value,
        };
      },
      time: undefined,
    });
    expect((html as Record<string, unknown>)['new-dataTime']).toBe(
      '2019-11-16 12:50:26',
    );
    expect(html.file).toBe(undefined);
  });

  it('re-exports isNil from es-toolkit', () => {
    expect(exportedIsNil).toBe(isNil);
    expect(isNil(null)).toBe(true);
    expect(isNil(undefined)).toBe(true);
    expect(isNil(0)).toBe(false);
    expect(isNil('')).toBe(false);
    expect(isNil({})).toBe(false);
    expect(isNil(true)).toBe(false);
  });

  it('🪓 isUrl', async () => {
    expect(isUrl('https://procomponents.ant.design/components/layout')).toBe(
      true,
    );
    expect(
      isUrl(
        'https://procomponents.ant.design/en-US/components/layout#basic-usage',
      ),
    ).toBe(true);
    expect(isUrl('procomponents.ant.design/en-US/components/layout')).toBe(
      false,
    );
    expect(
      isUrl('https:://procomponents.ant.design/en-US/components/layout'),
    ).toBe(false);
  });

  it('🪓 isDropdownValueType', async () => {
    expect(isDropdownValueType('date')).toBeTruthy();
    expect(isDropdownValueType('dateRange')).toBeFalsy();
    expect(isDropdownValueType('dateTimeRange')).toBeFalsy();
    expect(isDropdownValueType('timeRange')).toBeFalsy();
    expect(isDropdownValueType('select')).toBeTruthy();
  });

  it('🪓 LabelIconTip', async () => {
    const html = render(
      <LabelIconTip
        label="xxx"
        subTitle="xxx"
        tooltip={{
          icon: <CodeFilled />,
          overlay: 'tetx',
        }}
      />,
    );

    act(() => {
      const dom = html.baseElement.querySelector('div.ant-pro-core-label-tip');
      fireEvent.mouseDown(dom!);
      fireEvent.mouseLeave(dom!);
      fireEvent.mouseMove(dom!);
    });

    await html.findAllByText('xxx');

    // LabelIconTip 应正常渲染：label 文本、subTitle 文本、tooltip 容器都应存在
    expect(
      html.baseElement.querySelector('div.ant-pro-core-label-tip'),
    ).toBeTruthy();
    // label 'xxx' 应渲染（findAllByText 已确认存在）
    expect(html.baseElement.textContent).toContain('xxx');
    // 自定义 tooltip icon (CodeFilled) 应渲染
    expect(html.baseElement.querySelector('.anticon')).toBeTruthy();
  });

  it('🪓 isDeepEqualReact', async () => {
    const CustomComponent: React.FC<Record<string, unknown>> = () => {
      return <div />;
    };

    class Deep {
      constructor() {
        return;
      }
      a() {}
      b() {}
    }

    const DeepComponent = () => {
      const a = (
        <CustomComponent
          array={[
            1,
            2,
            3,
            4,
            { deep: true, nested: { deep: true, ignoreKey: false } },
          ]}
          map={
            new Map([
              ['key', 'value'],
              ['key2', 'value2'],
              ['key3', 'value3'],
            ])
          }
          set={new Set([1, 2, 3, 4, 5])}
          regexp={new RegExp('test', 'ig')}
          arrayBuffer={new Int8Array([1, 2, 3, 4, 5])}
          string="compare"
          number={0}
          null={null}
          nan={NaN}
          class={Deep}
          classInstance={new Deep()}
          className="class-name"
        />
      );

      const b = (
        <CustomComponent
          array={[
            1,
            2,
            3,
            4,
            { deep: true, nested: { deep: true, ignoreKey: true } },
          ]}
          map={
            new Map([
              ['key', 'value'],
              ['key2', 'value2'],
              ['key3', 'value3'],
            ])
          }
          set={new Set([1, 2, 3, 4, 5])}
          regexp={new RegExp('test', 'ig')}
          arrayBuffer={new Int8Array([1, 2, 3, 4, 5])}
          string="compare"
          number={0}
          null={null}
          nan={NaN}
          class={Deep}
          classInstance={new Deep()}
          className="class-name"
        />
      );

      return <>{isDeepEqualReact(a, b) ? 'equal' : 'not equal'}</>;
    };

    const html = render(<DeepComponent />);
    await html.findByText('not equal');
  });

  it('🪓 isDeepEqualReact should handle circular references', () => {
    const projectA: { id: string; name: string; payments?: unknown[] } = {
      id: '1',
      name: 'A',
    };
    const paymentA = { id: 'p1', amount: 100, project: projectA };
    projectA.payments = [paymentA];

    const projectB: { id: string; name: string; payments?: unknown[] } = {
      id: '1',
      name: 'A',
    };
    const paymentB = { id: 'p1', amount: 100, project: projectB };
    projectB.payments = [paymentB];

    expect(() => isDeepEqualReact(projectA, projectB)).not.toThrow();
    expect(isDeepEqualReact(projectA, projectB)).toBe(true);

    projectB.name = 'B';
    expect(isDeepEqualReact(projectA, projectB)).toBe(false);
  });

  it('🪓 isDeepEqualReact should handle shared references (DAG) without false negatives', () => {
    const shared = { x: 1 };
    const a = { left: shared, right: shared };
    const b = { left: { x: 1 }, right: { x: 1 } };

    expect(isDeepEqualReact(a, b)).toBe(true);
  });

  it('🪓 isDeepEqualReact should reject cycles at different ancestor depths', () => {
    const aRoot: { id: string; up?: object; down?: object } = { id: 'r' };
    const aChild: { id: string; up?: object; down?: object } = {
      id: 'c',
      up: aRoot,
    };
    aRoot.down = aChild;

    const bRoot: { id: string; up?: object; down?: object } = { id: 'r' };
    const bChild: { id: string; up?: object; down?: object } = { id: 'c' };
    bRoot.down = bChild;
    bChild.up = bChild;

    expect(isDeepEqualReact(aRoot, bRoot)).toBe(false);
  });

  it('🪓 nanoid', () => {
    if (!window.crypto.randomUUID) {
      window.crypto.randomUUID = () => '00000000-0000-4000-8000-000000000001';
    }
    const cryptoSpy = vi.spyOn(window.crypto, 'randomUUID');

    nanoid();

    expect(cryptoSpy).toHaveBeenCalled();
  });

  it('🪓 stringify', () => {
    expect(
      stringify({
        name: 'kiner',
        age: 28,
        liked: false,
        favs: ['Reading', 'Running'],
        userInfo: { fullName: 'kinertang' },
      }),
    ).toBe(
      '{"name":"kiner","age":28,"liked":false,"favs":["Reading","Running"],"userInfo":{"fullName":"kinertang"}}',
    );

    const json: Record<string, unknown> = {
      name: 'kiner',
      age: 28,
    };
    json.detail = json;
    expect(stringify(json)).toBe(
      '{"name":"kiner","age":28,"detail":"Magic circle!"}',
    );

    expect(
      stringify({
        name: 'kiner',
        age: BigInt(999),
      }),
    ).toBe('{"name":"kiner","age":999}');

    expect(
      stringify({
        name: 'kiner',
        age: BigInt(99999),
        node: <div>aaaa</div>,
        fn: function () {
          console.log(1);
        },
      }),
    ).toBe(
      '{"name":"kiner","age":99999,"node":{"type":"div","key":null,"ref":null,"props":{"children":"aaaa"},"_owner":null,"_store":{}}}',
    );
  });
});
