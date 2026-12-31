import { ProForm, ProFormMoney } from '@ant-design/pro-components';
import {
  act,
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react';
import { ConfigProvider } from 'antd';
import enGBIntl from 'antd/locale/en_GB';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

describe('💵 ProFormMoney', () => {
  const getMoneyInput = (container: HTMLElement) =>
    container.querySelector('input[id$="_amount"]') as HTMLInputElement;

  it('💵 ProFormMoney value expect number', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm
        onFinish={async (values) => {
          fn(values.amount);
        }}
      >
        <ProFormMoney name="amount" initialValue={44.33} />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('¥ 44.33');

    act(() => {
      fireEvent.click(container.querySelector('button.ant-btn-primary')!);
    });

    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(44.33);
    });
    // 提交后 input 值仍保持格式化的 ¥ 44.33
    expect(getMoneyInput(container).value).toBe('¥ 44.33');
  });

  it('💵 moneySymbol with global locale', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ConfigProvider locale={enGBIntl}>
        <ProForm
          onFinish={async (values) => {
            fn(values.amount);
          }}
        >
          <ProFormMoney name="amount" initialValue={44.33} />
        </ProForm>
      </ConfigProvider>,
    );

    expect(getMoneyInput(container).value).toBe('£ 44.33');

    act(() => {
      fireEvent.click(container.querySelector('button.ant-btn-primary')!);
    });

    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(44.33);
    });
    // ConfigProvider locale=enGB 时，币种符号保持 £
    expect(getMoneyInput(container).value).toBe('£ 44.33');
  });

  it('💵 moneySymbol with custom locale', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm
        onFinish={async (values) => {
          fn(values.amount);
        }}
      >
        <ProFormMoney name="amount" initialValue={44.33} locale="en-US" />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('$ 44.33');

    fireEvent.click(container.querySelector('button.ant-btn-primary')!);

    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(44.33);
    });
    // 自定义 locale=en-US 时，币种符号为 $
    expect(getMoneyInput(container).value).toBe('$ 44.33');
  });

  it('💵 keeps money symbols for locales outside the runtime message set', () => {
    const { container } = render(
      <ProForm>
        <ProFormMoney name="amount" initialValue={44.33} locale="fr-FR" />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('44,33\u00a0€');
  });

  it('💵 moneySymbol with custom symbol', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm
        onFinish={async (values) => {
          fn(values.amount);
        }}
      >
        <ProFormMoney name="amount" initialValue={44.33} customSymbol="💰" />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('💰 44.33');

    act(() => {
      fireEvent.click(container.querySelector('button.ant-btn-primary')!);
    });
    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(44.33);
    });
    // 自定义 customSymbol 应作为前缀展示
    expect(getMoneyInput(container).value).toBe('💰 44.33');
  });

  it('💵 can not input negative', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm
        onFinish={async (values) => {
          fn(values.amount);
        }}
      >
        <ProFormMoney name="amount" min={0} />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('');

    await fireEvent.change(getMoneyInput(container), {
      target: {
        value: '-55.33',
      },
    });
    act(() => {
      fireEvent.click(container.querySelector('button.ant-btn-primary')!);
    });
    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(undefined);
    });
    // min=0 时，提交校验应将负数视为非法 → 提交值为 undefined（关键断言）
    // input 显示值由 antd InputNumber 控制，可能仍展示用户输入
    expect(fn).toHaveBeenLastCalledWith(undefined);
  });

  it('💵 can input negative', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm
        onFinish={async (values) => {
          fn(values.amount);
        }}
      >
        <ProFormMoney name="amount" />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('');

    await fireEvent.change(getMoneyInput(container), {
      target: {
        value: '-55.33',
      },
    });

    expect(getMoneyInput(container).value).toBe('¥ -55.33');

    fireEvent.click(container.querySelector('button.ant-btn-primary')!);

    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(-55.33);
    });
    // 未设置 min 时允许负数，提交后值仍为 -55.33
    expect(getMoneyInput(container).value).toBe('¥ -55.33');
  });

  it.each([
    [3, '¥ 1,234,567.891'],
    [4, '¥ 1,234,567.8912'],
    [6, '¥ 1,234,567.891234'],
  ])(
    '💵 groups thousands by three digits when precision is %s',
    (precision, expected) => {
      const { container } = render(
        <ProForm initialValues={{ amount: 1234567.891234 }}>
          <ProFormMoney
            name="amount"
            locale="zh-CN"
            fieldProps={{ precision }}
          />
        </ProForm>,
      );
      expect(getMoneyInput(container).value).toBe(expected);
    },
  );

  it('💵 keeps the grouping while typing when precision is 4', async () => {
    const { container } = render(
      <ProForm>
        <ProFormMoney
          name="amount"
          locale="zh-CN"
          fieldProps={{ precision: 4 }}
        />
      </ProForm>,
    );
    const input = getMoneyInput(container);
    fireEvent.change(input, { target: { value: '9876543.1234' } });
    fireEvent.blur(input);
    await waitFor(() => {
      expect(input.value).toBe('¥ 9,876,543.1234');
    });
  });

  it('💵 update money precision when init', async () => {
    const fn = vi.fn();
    const { container } = render(
      <ProForm
        onFinish={async (values) => {
          fn(values.amount);
        }}
      >
        <ProFormMoney
          name="amount"
          initialValue={444444444.333333333}
          fieldProps={{ precision: 2 }}
          customSymbol="💰"
        />
      </ProForm>,
    );

    expect(getMoneyInput(container).value).toBe('💰 444,444,444.33');

    fireEvent.click(container.querySelector('button.ant-btn-primary')!);

    await waitFor(() => {
      expect(fn).toHaveBeenCalledWith(444444444.333333333);
    });
    // precision=2 应保留 2 位小数，并使用千分位分隔；提交值为原始未截断的精度
    expect(getMoneyInput(container).value).toBe('💰 444,444,444.33');
  });

  // https://github.com/ant-design/pro-components/issues/9090
  it('💵 ru-RU locale: symbol after value, no double symbol', async () => {
    const { container } = render(
      <ProForm submitter={false}>
        <ProFormMoney
          name="amount"
          initialValue={1234.56}
          locale="ru-RU"
        />
      </ProForm>,
    );
    // 编辑态：1 234,56 ₽（符号后置、窄不换行空格分组、逗号小数）
    expect(getMoneyInput(container).value).toBe('1\u00a0234,56\u00a0₽');
  });

  // https://github.com/ant-design/pro-components/issues/9090
  it('💵 ru-RU readonly: symbol after value, no double symbol', () => {
    const html = render(
      <ProForm submitter={false}>
        <ProFormMoney
          name="amount"
          initialValue={1234.56}
          locale="ru-RU"
          readonly
        />
      </ProForm>,
    );
    const text = html.baseElement.textContent || '';
    expect(text).toContain('1\u00a0234,56\u00a0₽');
    // 只出现一次 ₽，修复双重符号
    expect(text.match(/₽/g)?.length).toBe(1);
  });

  // https://github.com/ant-design/pro-components/issues/9090
  it('💵 numberFormatOptions in fieldProps takes effect', () => {
    const html = render(
      <ProForm submitter={false}>
        <ProFormMoney
          name="price"
          initialValue={1234.56}
          locale="ru-RU"
          fieldProps={{
            numberFormatOptions: {
              style: 'currency',
              currency: 'RUB',
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            },
          }}
          readonly
        />
      </ProForm>,
    );
    // numberFormatOptions 生效：0 位小数
    expect(html.baseElement.textContent).toContain('1\u00a0235\u00a0₽');
  });

  // https://github.com/ant-design/pro-components/issues/9090
  it('💵 default zh-CN behavior unchanged', () => {
    const html = render(
      <ProForm submitter={false}>
        <ProFormMoney name="amount" initialValue={1234.56} readonly />
      </ProForm>,
    );
    // 前置符号 + 逗号分组保持不变
    expect(html.baseElement.textContent).toContain('¥1,234.56');
  });

  it('💵 de-DE edit: group/decimal swap must not leave placeholder or swapped wrong', () => {
    const { container } = render(
      <ProForm submitter={false}>
        <ProFormMoney
          name="amount"
          initialValue={1234567.89}
          locale="de-DE"
          customSymbol="€"
        />
      </ProForm>,
    );
    const value = getMoneyInput(container).value;
    // de-DE：千分位为 `.`，小数为 `,`；占位符不得残留
    expect(value).toContain('1.234.567,89');
    expect(value).not.toContain('\u0001');
    expect(value).toMatch(/€/);
  });

  it('💵 fr-FR edit large number matches separator swap contract', () => {
    const { container } = render(
      <ProForm submitter={false}>
        <ProFormMoney name="amount" initialValue={1234567.89} locale="fr-FR" />
      </ProForm>,
    );
    const value = getMoneyInput(container).value;
    // fr-FR 编辑态：窄空格/空格分组 + 逗号小数（具体空白字符随 Intl）
    expect(value.replace(/[\s\u00a0\u202f]/g, ' ')).toMatch(
      /1 234 567,89/,
    );
    expect(value).not.toContain('\u0001');
  });
});
