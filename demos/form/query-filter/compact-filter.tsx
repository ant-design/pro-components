import { CompactFilter } from '@ant-design/pro-components';
import { useState } from 'react';

// 基于 antd Input.Search 的单行输入框：已选条件以标签展示在框内，
// 点框尾「点击此处添加筛选条件」添加条件（也可直接打字回车作关键词），
// 单选点选回填、多选/范围面板确定取消、文本标签原地编辑；
// 手动提交：点右侧搜索按钮才查询，清除按钮（allowClear 形态）清除所有条件。
export default () => {
  const [result, setResult] = useState('');

  return (
    <div style={{ padding: 24 }}>
      <CompactFilter
        initialValues={{ status: 'open' }}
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
        <CompactFilter.digitRange name="amount" label="金额" />
      </CompactFilter>
      {result && <pre aria-label="查询结果">{result}</pre>}
    </div>
  );
};
