import type { ProColumns } from '@ant-design/pro-components';
import { ProTable } from '@ant-design/pro-components';

type Order = {
  id: number;
  name: string;
  status: 'pending' | 'shipped' | 'done' | 'cancelled';
  channel: 'online' | 'store' | 'partner';
  amount: number;
  createdAt: string;
};

const orders: Order[] = [
  {
    id: 1,
    name: '无线耳机',
    status: 'pending',
    channel: 'online',
    amount: 399,
    createdAt: '2026-12-01',
  },
  {
    id: 2,
    name: '机械键盘',
    status: 'shipped',
    channel: 'online',
    amount: 899,
    createdAt: '2026-12-02',
  },
  {
    id: 3,
    name: '人体工学椅',
    status: 'done',
    channel: 'store',
    amount: 2599,
    createdAt: '2026-12-03',
  },
  {
    id: 4,
    name: '显示器支架',
    status: 'pending',
    channel: 'partner',
    amount: 299,
    createdAt: '2026-12-04',
  },
  {
    id: 5,
    name: '降噪耳机',
    status: 'done',
    channel: 'online',
    amount: 1299,
    createdAt: '2026-12-05',
  },
  {
    id: 6,
    name: '办公桌',
    status: 'shipped',
    channel: 'store',
    amount: 1899,
    createdAt: '2026-12-06',
  },
  {
    id: 7,
    name: '无线鼠标',
    status: 'cancelled',
    channel: 'online',
    amount: 199,
    createdAt: '2026-12-07',
  },
  {
    id: 8,
    name: '笔记本电脑',
    status: 'pending',
    channel: 'partner',
    amount: 7999,
    createdAt: '2026-12-08',
  },
  {
    id: 9,
    name: '蓝牙音箱',
    status: 'done',
    channel: 'store',
    amount: 599,
    createdAt: '2026-12-09',
  },
  {
    id: 10,
    name: '平板电脑',
    status: 'shipped',
    channel: 'online',
    amount: 3499,
    createdAt: '2026-12-10',
  },
  {
    id: 11,
    name: '充电宝',
    status: 'pending',
    channel: 'online',
    amount: 149,
    createdAt: '2026-12-11',
  },
  {
    id: 12,
    name: '智能手表',
    status: 'done',
    channel: 'partner',
    amount: 2199,
    createdAt: '2026-12-12',
  },
];

type SearchParams = {
  name?: string;
  status?: Order['status'];
  channel?: Order['channel'][];
  amount?: [number | undefined, number | undefined];
  createdAt?: [string | undefined, string | undefined];
};

const columns: ProColumns<Order>[] = [
  {
    title: '商品名称',
    dataIndex: 'name',
    fieldProps: { placeholder: '输入关键词，如：耳机' },
  },
  {
    title: '状态',
    dataIndex: 'status',
    valueType: 'select',
    valueEnum: {
      pending: { text: '待发货', status: 'Warning' },
      shipped: { text: '已发货', status: 'Processing' },
      done: { text: '已完成', status: 'Success' },
      cancelled: { text: '已取消', status: 'Error' },
    },
  },
  {
    title: '渠道',
    dataIndex: 'channel',
    valueType: 'select',
    valueEnum: {
      online: '线上商城',
      store: '线下门店',
      partner: '合作伙伴',
    },
    fieldProps: { mode: 'multiple', placeholder: '可多选' },
  },
  {
    title: '金额',
    dataIndex: 'amount',
    valueType: 'digitRange',
    render: (_, record) => `¥ ${record.amount.toLocaleString()}`,
  },
  {
    title: '下单时间',
    dataIndex: 'createdAt',
    valueType: 'dateRange',
    render: (_, record) => record.createdAt,
  },
];

export default () => (
  <ProTable<Order, SearchParams>
    headerTitle="订单列表"
    rowKey="id"
    columns={columns}
    // 紧凑筛选：条件以标签收进工具栏的一个输入框，
    // 点框尾添加区添加条件，手动点右侧搜索按钮才查询，清除按钮清除所有条件并立即以空条件重新查询
    search={{ filterType: 'compact', defaultActiveFields: ['status'] }}
    pagination={{ pageSize: 5 }}
    request={async (params) => {
      const { name, status, channel, amount, createdAt } = params;
      const data = orders.filter((order) => {
        if (name && !order.name.includes(name)) return false;
        if (status && order.status !== status) return false;
        if (channel?.length && !channel.includes(order.channel)) return false;
        if (amount) {
          if (amount[0] != null && order.amount < amount[0]) return false;
          if (amount[1] != null && order.amount > amount[1]) return false;
        }
        if (createdAt) {
          if (createdAt[0] && order.createdAt < createdAt[0]) return false;
          if (createdAt[1] && order.createdAt > createdAt[1]) return false;
        }
        return true;
      });
      return { data, total: data.length, success: true };
    }}
  />
);
