import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('query the packaged server over stdio', async (t) => {
  const client = new Client({ name: 'test', version: '1' });
  t.after(() => client.close());
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fileURLToPath(new URL('./cli.mjs', import.meta.url))],
    }),
  );
  const call = (name, args) => client.callTool({ name, arguments: args });
  const text = async (name, args) => {
    const response = await call(name, args);
    assert.ok(!response.isError, response.content[0].text);
    return response.content[0].text;
  };

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), [
    'pro_demo',
    'pro_doc',
    'pro_info',
    'pro_list',
  ]);
  assert.match(await text('pro_list', {}), /ProFormCascader/);
  const props = await text('pro_info', {
    component: 'ProLayout',
    prop: 'navTheme',
  });
  assert.match(props, /导航主题.*realDark/);
  assert.doesNotMatch(props, /onCollapse/);
  assert.match(
    await text('pro_doc', { component: 'table', locale: 'en-US' }),
    /ProTable.*Advanced Table/,
  );
  assert.match(
    await text('pro_info', { component: 'ProFormCascader' }),
    /fieldProps/,
  );
  for (const locale of ['zh-CN', 'en-US']) {
    const table = await text('pro_doc', { component: 'ProTable', locale });
    assert.match(
      table,
      /### (搜索表单自定义|Search Form Customization)[\s\S]*formItemRender: \(/,
    );
    assert.doesNotMatch(table, /^title: Demos/m);
    const list = await text('pro_list', { locale });
    for (const [component, heading] of [
      ['ProFormCheckbox.Group', 'ProFormCheckbox'],
      ['ProFormTimePicker.RangePicker', 'ProFormTimePicker'],
      ['ProFormDatePicker.Month', 'ProFormDatePicker'],
      ['ProFormDateWeekRangePicker', 'ProFormDateRangePicker'],
      ['ProFormColorPicker', 'ProFormColorPicker'],
      ['ProFormText.Password', 'ProFormText.Password'],
    ]) {
      assert.ok(list.includes(component));
      const info = await text('pro_info', { component, locale });
      assert.ok(info.includes('### ' + heading + '\n'));
      assert.doesNotMatch(info, /### ProFormCascader/);
    }
    const shared = await text('pro_info', {
      component: 'ProFormCascader',
      locale,
      prop: 'width',
    });
    assert.match(shared, /\| width \|/);
    assert.match(shared, /"xs".*"sm".*"md".*"lg".*"xl"/);
    assert.doesNotMatch(shared, /ProFormSelect/);
    const input = await text('pro_info', { component: 'ProFormText', locale });
    assert.match(input, /### ProFormText\n/);
    assert.match(input, /\| allowClear \|/);
  }
  assert.match(
    await text('pro_demo', { component: 'ProTable' }),
    /table\/single\.tsx/,
  );
  assert.match(
    await text('pro_demo', { component: 'layout', id: 'layout/nav-theme.tsx' }),
    /<ProLayout/,
  );
  for (const [tool, args] of [
    ['pro_doc', { component: '../package.json' }],
    ['pro_demo', { component: 'layout', id: '../../package.json' }],
    ['pro_demo', { component: 'layout', id: 'table/single.tsx' }],
    ['pro_info', { component: 'table', prop: 'unknownProperty' }],
    ['pro_list', { locale: 'xx' }],
  ])
    assert.equal((await call(tool, args)).isError, true);
});
