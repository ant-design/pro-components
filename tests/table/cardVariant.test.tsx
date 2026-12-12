import type { ProTableProps } from '@ant-design/pro-components';
import { BaseProList, ProList, ProTable } from '@ant-design/pro-components';
import { cleanup, render } from '@testing-library/react';
import { ConfigProvider } from 'antd';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { isBordered, resolveTableCardVariant } from '../../src/table/utils';

type RecordType = { key: string; name: string };
type TableProps = ProTableProps<RecordType, Record<string, any>>;
type Variant = 'outlined' | 'borderless';
/** ConfigProvider.card.variant；undefined 表示不配置 */
type ConfigCardVariant = Variant | undefined;

afterEach(() => {
  cleanup();
});

const rows: RecordType[] = [{ key: '1', name: 'a' }];
const columns: TableProps['columns'] = [{ title: 'Name', dataIndex: 'name' }];

const Table = (props: Partial<TableProps>) => (
  <ProTable<RecordType>
    rowKey="key"
    dataSource={rows}
    columns={columns}
    {...props}
  />
);

/** 表格区卡片：包着 .ant-table 的最近一层 ProCard */
const getTableCard = (container: HTMLElement) =>
  container.querySelector('.ant-table')?.closest('.ant-pro-card') ?? null;

/** 搜索区卡片 */
const getSearchCard = (container: HTMLElement) =>
  container.querySelector('.ant-pro-table-search');

/**
 * 读取卡片实际渲染的 variant。
 * antd 路径由 antd Card 打 `ant-card-bordered`，
 * legacy 路径（ghost 等）打 `ant-pro-card-border`，两者都表示 outlined。
 */
const getRenderedVariant = (card: Element | null): Variant => {
  expect(card).toBeTruthy();
  return card!.classList.contains('ant-card-bordered') ||
    card!.classList.contains('ant-pro-card-border')
    ? 'outlined'
    : 'borderless';
};

/** 断言表格卡片与搜索卡片的 variant */
const expectCardVariants = (
  container: HTMLElement,
  expected: { table: Variant; search: Variant },
) => {
  expect(getRenderedVariant(getTableCard(container))).toBe(expected.table);
  expect(getRenderedVariant(getSearchCard(container))).toBe(expected.search);
};

/** 包一层指定 card.variant 的 ConfigProvider；undefined 时不包 */
const withCardVariant = (
  cardVariant: ConfigCardVariant,
  child: ReactElement,
) =>
  cardVariant ? (
    <ConfigProvider card={{ variant: cardVariant }}>{child}</ConfigProvider>
  ) : (
    child
  );

/** 在指定的 ConfigProvider.card.variant 下渲染 ProTable */
const renderTable = (
  cardVariant: ConfigCardVariant,
  props: Partial<TableProps> = {},
) => render(withCardVariant(cardVariant, <Table {...props} />));

describe('ProTable card variant', () => {
  describe('未配置 ConfigProvider.card.variant', () => {
    it('未传 cardBordered / cardProps.variant：两张卡片都是 borderless（历史默认）', () => {
      expectCardVariants(renderTable(undefined).container, {
        table: 'borderless',
        search: 'borderless',
      });
    });

    it('cardProps.variant = outlined：表格卡片为 outlined，不被覆盖', () => {
      expectCardVariants(
        renderTable(undefined, { cardProps: { variant: 'outlined' } })
          .container,
        { table: 'outlined', search: 'borderless' },
      );
    });

    it('cardProps 中 cardBordered 之外的属性照常生效', () => {
      const container = renderTable(undefined, {
        cardProps: { title: '标题', variant: 'outlined' },
      }).container;

      expect(getRenderedVariant(getTableCard(container))).toBe('outlined');
      expect(getTableCard(container)?.textContent).toContain('标题');
    });

    it('全局 ConfigProvider.variant 不参与回退，保持 borderless', () => {
      // 只认 card.variant：全局 variant 若参与回退，
      // 配置了它的存量页面会从历史默认（无边框）变成有边框
      const { container } = render(
        <ConfigProvider variant="outlined">
          <Table />
        </ConfigProvider>,
      );

      expectCardVariants(container, {
        table: 'borderless',
        search: 'borderless',
      });
    });
  });

  describe('ConfigProvider.card.variant = outlined', () => {
    it('未传 cardBordered：两张卡片都继承 outlined', () => {
      expectCardVariants(renderTable('outlined').container, {
        table: 'outlined',
        search: 'outlined',
      });
    });

    it('cardBordered={false}：两张卡片都是 borderless', () => {
      expectCardVariants(
        renderTable('outlined', { cardBordered: false }).container,
        {
          table: 'borderless',
          search: 'borderless',
        },
      );
    });

    it('cardBordered={{ search: false }}：搜索卡片 borderless，表格卡片回退继承 outlined', () => {
      expectCardVariants(
        renderTable('outlined', { cardBordered: { search: false } }).container,
        { table: 'outlined', search: 'borderless' },
      );
    });

    it('cardBordered={{ table: false }}：表格卡片 borderless，搜索卡片回退继承 outlined', () => {
      expectCardVariants(
        renderTable('outlined', { cardBordered: { table: false } }).container,
        { table: 'borderless', search: 'outlined' },
      );
    });

    it('cardProps.variant = borderless：优先于全局配置', () => {
      expectCardVariants(
        renderTable('outlined', { cardProps: { variant: 'borderless' } })
          .container,
        { table: 'borderless', search: 'outlined' },
      );
    });

    it('ghost（legacy 路径）：两张卡片同样继承 outlined', () => {
      const container = renderTable('outlined', { ghost: true }).container;

      expect(getTableCard(container)).toHaveClass('ant-pro-card-legacy');
      expect(getSearchCard(container)).toHaveClass('ant-pro-card-legacy');
      expectCardVariants(container, { table: 'outlined', search: 'outlined' });
    });

    it('ghost（legacy 路径）+ cardBordered={false}：两张卡片都是 borderless', () => {
      expectCardVariants(
        renderTable('outlined', { ghost: true, cardBordered: false }).container,
        { table: 'borderless', search: 'borderless' },
      );
    });
  });

  describe('ConfigProvider.card.variant = borderless', () => {
    it('未传 cardBordered：两张卡片都是 borderless', () => {
      expectCardVariants(renderTable('borderless').container, {
        table: 'borderless',
        search: 'borderless',
      });
    });

    it('cardBordered={true}：两张卡片都是 outlined', () => {
      expectCardVariants(
        renderTable('borderless', { cardBordered: true }).container,
        {
          table: 'outlined',
          search: 'outlined',
        },
      );
    });

    it('cardBordered={{ search: true }}：搜索卡片 outlined，表格卡片回退继承 borderless', () => {
      expectCardVariants(
        renderTable('borderless', { cardBordered: { search: true } }).container,
        { table: 'borderless', search: 'outlined' },
      );
    });

    it('cardProps.variant = outlined：优先于全局配置', () => {
      expectCardVariants(
        renderTable('borderless', { cardProps: { variant: 'outlined' } })
          .container,
        { table: 'outlined', search: 'borderless' },
      );
    });
  });

  describe('cardBordered 与 cardProps.variant 同时配置', () => {
    it('cardBordered={false} 压过 cardProps.variant = outlined：表格卡片 borderless', () => {
      expectCardVariants(
        renderTable(undefined, {
          cardBordered: false,
          cardProps: { variant: 'outlined' },
        }).container,
        { table: 'borderless', search: 'borderless' },
      );
    });

    it('cardBordered={true} 压过 cardProps.variant = borderless：表格卡片 outlined', () => {
      expectCardVariants(
        renderTable(undefined, {
          cardBordered: true,
          cardProps: { variant: 'borderless' },
        }).container,
        { table: 'outlined', search: 'outlined' },
      );
    });

    it('cardBordered={{ search: false }} 不影响表格卡片的 cardProps.variant', () => {
      expectCardVariants(
        renderTable(undefined, {
          cardBordered: { search: false },
          cardProps: { variant: 'outlined' },
        }).container,
        { table: 'outlined', search: 'borderless' },
      );
    });
  });

  describe('cardProps.ghost', () => {
    const isGhost = (container: HTMLElement) => {
      const card = getTableCard(container);
      expect(card).toBeTruthy();
      return card!.classList.contains('ant-pro-card-ghost');
    };

    it('未传 ghost 时 cardProps.ghost 生效', () => {
      const container = renderTable(undefined, {
        cardProps: { ghost: true },
      }).container;

      expect(isGhost(container)).toBe(true);
    });

    it('未传 cardProps.ghost 时保持非幽灵模式', () => {
      expect(isGhost(renderTable(undefined).container)).toBe(false);
    });

    it('ghost prop 压过 cardProps.ghost', () => {
      const container = renderTable(undefined, {
        ghost: false,
        cardProps: { ghost: true },
      }).container;

      expect(isGhost(container)).toBe(false);
    });

    it('ghost 与 variant 的解析互不影响', () => {
      // ghost 走 legacy 路径，边框由 pro-card-border 体现
      const container = renderTable('outlined', {
        cardProps: { ghost: true },
      }).container;

      expect(isGhost(container)).toBe(true);
      expect(getRenderedVariant(getTableCard(container))).toBe('outlined');
    });

    it('cardProps.ghost 与 size="small" 同时设置时内容区没有 padding', () => {
      // 小尺寸规则的权重与 ghost 相同，不能把 ghost 去掉的 padding 加回来
      const container = renderTable(undefined, {
        headerTitle: '标题',
        cardProps: { ghost: true, size: 'small' },
      }).container;
      const body = getTableCard(container)!.querySelector<HTMLElement>(
        ':scope > .ant-pro-card-body',
      )!;
      const style = getComputedStyle(body);

      expect(parseFloat(style.paddingInline)).toBe(0);
      expect(parseFloat(style.paddingBlock)).toBe(0);
    });
  });
});

describe('ProTable card variant 的运行时切换', () => {
  it('ConfigProvider.card.variant 变更时两张卡片都跟着重新渲染', () => {
    const { container, rerender } = renderTable('outlined');
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });

    rerender(withCardVariant('borderless', <Table />));
    expectCardVariants(container, {
      table: 'borderless',
      search: 'borderless',
    });

    rerender(withCardVariant('outlined', <Table />));
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });

    // 移除 ConfigProvider 后回到历史默认
    rerender(<Table />);
    expectCardVariants(container, {
      table: 'borderless',
      search: 'borderless',
    });
  });

  it('cardBordered 在「未传」与 false 之间切换时搜索卡片跟着切换', () => {
    // undefined 不能被当成 false：前者继承全局配置，后者是无边框
    const { container, rerender } = renderTable('outlined');
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });

    rerender(withCardVariant('outlined', <Table cardBordered={false} />));
    expectCardVariants(container, {
      table: 'borderless',
      search: 'borderless',
    });

    rerender(withCardVariant('outlined', <Table />));
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });
  });

  it('cardBordered 对象里 search 在「未定义」与 false 之间切换时搜索卡片跟着切换', () => {
    const { container, rerender } = renderTable('outlined', {
      cardBordered: { table: true },
    });
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });

    rerender(
      withCardVariant(
        'outlined',
        <Table cardBordered={{ table: true, search: false }} />,
      ),
    );
    expectCardVariants(container, { table: 'outlined', search: 'borderless' });

    rerender(
      withCardVariant('outlined', <Table cardBordered={{ table: true }} />),
    );
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });
  });

  it('cardBordered 在 true 与 false 之间切换时两张卡片跟着切换', () => {
    const { container, rerender } = renderTable(undefined, {
      cardBordered: true,
    });
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });

    rerender(<Table cardBordered={false} />);
    expectCardVariants(container, {
      table: 'borderless',
      search: 'borderless',
    });

    rerender(<Table cardBordered={{ search: true, table: true }} />);
    expectCardVariants(container, { table: 'outlined', search: 'outlined' });
  });

  it('cardProps.variant 变更时表格卡片跟着切换', () => {
    const { container, rerender } = renderTable(undefined, {
      cardProps: { variant: 'outlined' },
    });
    expect(getRenderedVariant(getTableCard(container))).toBe('outlined');

    rerender(<Table cardProps={{ variant: 'borderless' }} />);
    expect(getRenderedVariant(getTableCard(container))).toBe('borderless');

    rerender(<Table cardProps={{ variant: 'outlined' }} />);
    expect(getRenderedVariant(getTableCard(container))).toBe('outlined');
  });

  it('数据变化引起的重复渲染不会改变卡片 variant', () => {
    const { container, rerender } = renderTable('outlined');
    rerender(
      withCardVariant(
        'outlined',
        <ProTable<RecordType>
          rowKey="key"
          dataSource={[...rows, { key: '2', name: 'b' }]}
          columns={columns}
        />,
      ),
    );

    expectCardVariants(container, { table: 'outlined', search: 'outlined' });
  });
});

describe('ProList card variant', () => {
  const listColumns: TableProps['columns'] = [
    { dataIndex: 'name', listSlot: 'title' },
  ];

  type CardProps = Pick<TableProps, 'cardBordered' | 'cardProps'>;

  // 逐个透传而不用 rest 展开：入参类型里的 dataSource 会让 JSX 报 TS2322
  const List = ({ cardBordered, cardProps }: CardProps) => (
    <ProList<RecordType>
      rowKey="key"
      dataSource={rows}
      columns={listColumns}
      search={false}
      cardBordered={cardBordered}
      cardProps={cardProps}
    />
  );

  /** ProList 根节点自身也带 .ant-pro-list，要从列表容器往上找卡片 */
  const getListCard = (container: HTMLElement) =>
    container
      .querySelector('.ant-pro-list-container')
      ?.closest('.ant-pro-card') ?? null;

  const renderList = (cardVariant: ConfigCardVariant, props: CardProps = {}) =>
    render(withCardVariant(cardVariant, <List {...props} />)).container;

  it('未配置 ConfigProvider.card.variant 且未传 cardBordered：保持 borderless', () => {
    expect(getRenderedVariant(getListCard(renderList(undefined)))).toBe(
      'borderless',
    );
  });

  it('未传 cardBordered：继承 ConfigProvider.card.variant', () => {
    expect(getRenderedVariant(getListCard(renderList('outlined')))).toBe(
      'outlined',
    );
  });

  it('cardBordered={false}：压过 ConfigProvider.card.variant', () => {
    expect(
      getRenderedVariant(
        getListCard(
          renderList('outlined', {
            cardBordered: false,
          }),
        ),
      ),
    ).toBe('borderless');
  });

  it('cardProps.variant = outlined：不再被覆盖', () => {
    expect(
      getRenderedVariant(
        getListCard(
          renderList('borderless', {
            cardProps: { variant: 'outlined' },
          }),
        ),
      ),
    ).toBe('outlined');
  });

  it('BaseProList 默认不包卡片，显式传 cardProps 后同样继承 ConfigProvider.card.variant', () => {
    // 用展开透传：显式传 cardProps={undefined} 会覆盖 BaseProList 默认的 false
    const BaseList = (props: CardProps) => (
      <BaseProList<RecordType>
        rowKey="key"
        dataSource={rows}
        columns={listColumns}
        {...props}
      />
    );
    const renderBase = (props: CardProps) =>
      render(withCardVariant('outlined', <BaseList {...props} />)).container;

    expect(getListCard(renderBase({}))).toBeNull();
    expect(getRenderedVariant(getListCard(renderBase({ cardProps: {} })))).toBe(
      'outlined',
    );
  });
});

describe('isBordered / resolveTableCardVariant', () => {
  it('isBordered 保持向后兼容：未传 cardBordered 时仍返回 false', () => {
    // 该函数随产物发布，可经包路径深层导入 table/utils，
    // 不能把「未传」的返回值从 false 改成 undefined
    expect(isBordered('table')).toBe(false);
    expect(isBordered('search', undefined)).toBe(false);
    expect(isBordered('table', true)).toBe(true);
    expect(isBordered('table', false)).toBe(false);
    expect(isBordered('table', { table: true })).toBe(true);
    expect(isBordered('table', { search: true })).toBeUndefined();
  });

  it('cardBordered 显式配置时优先级最高', () => {
    expect(
      resolveTableCardVariant('table', true, 'borderless', 'borderless'),
    ).toBe('outlined');
    expect(
      resolveTableCardVariant('table', false, 'outlined', 'outlined'),
    ).toBe('borderless');
    expect(
      resolveTableCardVariant(
        'table',
        { table: true },
        'borderless',
        undefined,
      ),
    ).toBe('outlined');
    expect(
      resolveTableCardVariant(
        'table',
        { table: false },
        'outlined',
        'outlined',
      ),
    ).toBe('borderless');
    // 对象里没有对应字段时不命中，继续向下回退
    expect(
      resolveTableCardVariant('table', { search: true }, 'outlined', undefined),
    ).toBe('outlined');
    expect(
      resolveTableCardVariant('search', { table: true }, undefined, 'outlined'),
    ).toBe('outlined');
  });

  it('未显式配置 cardBordered 时依次回退到 cardProps.variant、card.variant、borderless', () => {
    expect(
      resolveTableCardVariant('table', undefined, 'outlined', 'borderless'),
    ).toBe('outlined');
    expect(
      resolveTableCardVariant('table', undefined, undefined, 'outlined'),
    ).toBe('outlined');
    expect(
      resolveTableCardVariant('table', undefined, undefined, undefined),
    ).toBe('borderless');
    expect(
      resolveTableCardVariant('search', { table: true }, undefined, undefined),
    ).toBe('borderless');
    // 空对象等价于未配置
    expect(resolveTableCardVariant('table', {}, undefined, 'outlined')).toBe(
      'outlined',
    );
  });
});
