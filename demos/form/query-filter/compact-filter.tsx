import { CompactFilter } from '@ant-design/pro-components';
import { ConfigProvider, Segmented, Space } from 'antd';
import { useState } from 'react';

// 基于 antd Input.Search 的单行输入框：已选条件以标签展示在框内，
// 点框尾「点击此处添加筛选条件」添加条件（选文本字段展示尾部「字段名:」前缀，
// 也可直接打字回车作关键词，空输入 Backspace 依次清除前缀与前一个标签），
// 单选点选回填、多选与竖排数字/日期/时间范围面板确定取消、已有标签弹层编辑；
// 手动提交：点右侧搜索按钮才查询，清除按钮（allowClear 形态）清除所有条件。
export default () => {
  const [result, setResult] = useState('');
  const [overflow, setOverflow] = useState<'scroll' | 'wrap'>('scroll');
  const [variant, setVariant] = useState<
    'outlined' | 'filled' | 'borderless' | 'underlined'
  >('outlined');
  const [size, setSize] = useState<'small' | 'middle' | 'large'>('middle');
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');

  return (
    <div style={{ padding: 24, display: 'grid', gap: 16 }}>
      <Space wrap size={[12, 8]}>
        <Segmented
          size="small"
          value={overflow}
          onChange={(value) => setOverflow(value as 'scroll' | 'wrap')}
          options={[
            { label: '横向滚动 (scroll)', value: 'scroll' },
            { label: '多行换行 (wrap)', value: 'wrap' },
          ]}
        />
        <Segmented
          size="small"
          value={variant}
          onChange={(value) =>
            setVariant(
              value as 'outlined' | 'filled' | 'borderless' | 'underlined',
            )
          }
          options={['outlined', 'filled', 'borderless', 'underlined']}
        />
        <Segmented
          size="small"
          value={size}
          onChange={(value) => setSize(value as 'small' | 'middle' | 'large')}
          options={['small', 'middle', 'large']}
        />
        <Segmented
          size="small"
          value={direction}
          onChange={(value) => setDirection(value as 'ltr' | 'rtl')}
          options={[
            { label: 'LTR', value: 'ltr' },
            { label: 'RTL', value: 'rtl' },
          ]}
        />
      </Space>
      <ConfigProvider direction={direction}>
        <CompactFilter
          overflow={overflow}
          variant={variant}
          size={size}
          initialValues={{
            status: 'open',
            channel: ['online', 'store'],
          }}
          onFinish={async (values) => {
            setResult(JSON.stringify(values, null, 2));
          }}
          onReset={() => {
            setResult('');
          }}
        >
          <CompactFilter.select
            name="status"
            label="状态"
            valueEnum={{ open: '待处理', closed: '已完成' }}
          />
          <CompactFilter.input name="keyword" label="关键词" />
          <CompactFilter.select
            name="channel"
            label="渠道"
            valueEnum={{
              online: '线上商城',
              store: '线下门店',
              partner: '合作伙伴',
            }}
            fieldProps={{ mode: 'multiple' }}
          />
          <CompactFilter.dateRange name="createdAt" label="创建时间" />
          <CompactFilter.timeRange name="period" label="营业时段" />
          <CompactFilter.digitRange name="amount" label="金额" />
          <CompactFilter.textArea name="remark" label="备注" />
        </CompactFilter>
      </ConfigProvider>
      {result && <pre aria-label="查询结果">{result}</pre>}
    </div>
  );
};
