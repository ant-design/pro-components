import type {
  ProColumns,
  ProFormColumnsType,
} from '@ant-design/pro-components';
import {
  BetaSchemaForm,
  ProConfigProvider,
  ProTable,
} from '@ant-design/pro-components';
import { Input, Space } from 'antd';
import { useState, type FocusEvent } from 'react';

// 订单号 / 注册号等非纯数字编号的范围筛选：pro-components 没有内置的
// string range valueType（digitRange 是 InputNumber，输不了字母），
// 可以通过 ProConfigProvider 的 valueTypeMap 注册一个自定义 textRange。
// 值格式为 [string, string]，单边为空时该侧为 undefined，
// 两端都为空时整个值为 undefined：
// 只有首值表示 >= 首值（标签「≥ A100」），只有尾值表示 <= 尾值（标签「≤ A200」）；
// 两端都填且顺序颠倒时，离开编辑器失焦按字典序自动交换；
// 焦点只是在两个 Input 之间切换时不交换，避免改首端时被旧尾端顶掉。
// CompactFilter 按 valueType 名推断编辑形态，名字带 Range 即进范围面板，
// 标签显示为「A100 - A200」，无需改 CompactFilter 代码。
type TextRangeValue = [string | undefined, string | undefined];

const TextRangeEditor = ({
  value,
  onChange,
}: {
  value?: TextRangeValue;
  onChange?: (value: TextRangeValue | undefined) => void;
}) => {
  const handleChange = (index: 0 | 1, text: string) => {
    const next: TextRangeValue = [value?.[0], value?.[1]];
    next[index] = text || undefined;
    // 两端都空时在这里就归一为 undefined：提交不一定经过失焦
    // （如 QueryFilter 里按 Enter 直接提交），不能等到失焦再清理
    onChange?.(next[0] || next[1] ? next : undefined);
  };

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    // 焦点仍在编辑器内部（首尾 Input 之间切换）时不交换，
    // 等真正离开编辑器再按字典序纠正顺序
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return;
    }
    const [start, end] = value ?? [];
    if (start && end && start > end) {
      onChange?.([end, start]);
    }
  };

  return (
    <Space.Compact block onBlur={handleBlur}>
      <Input
        value={value?.[0]}
        placeholder="起始编号，如 A100"
        onChange={(event) => handleChange(0, event.target.value)}
        style={{ width: 'calc((100% - 30px) / 2)' }}
      />
      <span
        aria-hidden
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 30,
          boxSizing: 'border-box',
          border: '1px solid #d9d9d9',
          borderInline: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.02)',
          color: 'rgba(0, 0, 0, 0.45)',
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      >
        ~
      </span>
      <Input
        value={value?.[1]}
        placeholder="结束编号，如 A200"
        onChange={(event) => handleChange(1, event.target.value)}
        style={{ width: 'calc((100% - 30px) / 2)' }}
      />
    </Space.Compact>
  );
};

// tests/form/compactFilter.test.tsx 直接复用这份注册，测试与示例始终是同一份实现
export const textRangeValueTypeMap = {
  textRange: {
    render: (text: unknown) => {
      // 表格单元格里 orderNo 是单个字符串，原样显示；范围数组才拼方向/区间
      if (typeof text === 'string') return <>{text || '-'}</>;
      if (!Array.isArray(text)) return <>-</>;
      const [start, end] = text as TextRangeValue;
      if (start && end)
        return (
          <>
            {start} - {end}
          </>
        );
      if (start) return <>≥ {start}</>;
      if (end) return <>≤ {end}</>;
      return <>-</>;
    },
    formItemRender: (
      _text: unknown,
      props: { fieldProps?: Record<string, unknown> },
    ) => <TextRangeEditor {...props?.fieldProps} />,
  },
};

type Order = {
  id: number;
  orderNo: string;
  name: string;
};

const orders: Order[] = [
  { id: 1, orderNo: 'A100', name: '无线耳机' },
  { id: 2, orderNo: 'A150', name: '机械键盘' },
  { id: 3, orderNo: 'A200', name: '人体工学椅' },
  { id: 4, orderNo: 'B010', name: '显示器支架' },
  { id: 5, orderNo: 'B020', name: '降噪耳机' },
];

const inTextRange = (text: string, range?: TextRangeValue) => {
  if (!range) return true;
  const [start, end] = range;
  if (start && text < start) return false;
  if (end && text > end) return false;
  return true;
};

type SearchValues = {
  orderNo?: TextRangeValue;
  name?: string;
};

const formColumns: ProFormColumnsType<SearchValues, 'textRange'>[] = [
  { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
  { title: '商品名称', dataIndex: 'name', valueType: 'text' },
];

const tableColumns: ProColumns<Order, 'textRange'>[] = [
  { title: '订单号', dataIndex: 'orderNo', valueType: 'textRange' },
  { title: '商品名称', dataIndex: 'name' },
];

export default () => {
  const [result, setResult] = useState('');

  return (
    <ProConfigProvider valueTypeMap={textRangeValueTypeMap}>
      <div style={{ padding: 24, display: 'grid', gap: 24 }}>
        <div>
          <BetaSchemaForm<SearchValues, 'textRange'>
            layoutType="CompactFilter"
            columns={formColumns}
            onFinish={async (values) => {
              setResult(JSON.stringify(values, null, 2));
            }}
            onReset={() => setResult('')}
          />
          {result && <pre aria-label="查询结果">{result}</pre>}
        </div>
        <ProTable<Order, SearchValues, 'textRange'>
          headerTitle="订单列表（订单号范围筛选）"
          rowKey="id"
          columns={tableColumns}
          search={{ filterType: 'compact' }}
          pagination={false}
          request={async (params) => {
            const data = orders.filter(
              (order) =>
                inTextRange(order.orderNo, params.orderNo) &&
                (!params.name || order.name.includes(params.name)),
            );
            return { data, total: data.length, success: true };
          }}
        />
      </div>
    </ProConfigProvider>
  );
};
