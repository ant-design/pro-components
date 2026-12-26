import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
// Resolve the ESM and CJS builds as separate StyleContexts without installing
// a second version of cssinjs. Only the Pro copy receives the layer prop.
const { outputFiles } = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: 'tsx',
    contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {ConfigProvider} from 'antd';
      import {StyleProvider} from '@ant-design/cssinjs';
      import {ProLayout, ProCard} from './es/index.js';
      import '@ant-design/pro-components/zero-runtime.css';
      const {layout, zeroRuntime, layer, height, popup} = window.scenario;
      const route={routes:[{name:'Parent',path:'/parent',routes:[{name:'Child',path:'/parent/child'}]}]};
      const header = {heightLayoutHeader:height,colorBgHeader:'#2f54eb',colorTextMenu:'#fff'};
      if (popup) header.colorBgMenuElevated = popup;
      createRoot(document.querySelector('#app')).render(
        <StyleProvider layer={layer}>
          <ConfigProvider theme={{zeroRuntime,hashed:false,cssVar:{key:'test'}}}>
            <ProLayout layout={layout} collapsed={false} fixSiderbar siderWidth={280}
              route={route} title="Test" logo={false} location={{pathname:'/parent/child'}} token={{header}}>
              <ProCard title="Card">Body</ProCard>
            </ProLayout>
          </ConfigProvider>
        </StyleProvider>
      );
    `,
  },
  bundle: true,
  write: false,
  outdir: 'out',
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'isolate-style-contexts',
      setup(b) {
        b.onResolve({ filter: /^@ant-design\/cssinjs$/ }, ({ importer }) => ({
          path: require.resolve(
            importer.includes('node_modules')
              ? '@ant-design/cssinjs/es/index.js'
              : '@ant-design/cssinjs/lib/index.js',
          ),
        }));
      },
    },
  ],
});
const js = outputFiles.find((f) => f.path.endsWith('.js')).text;
const css = outputFiles.find((f) => f.path.endsWith('.css')).text;
assert(css.includes('.ant-btn') && css.includes('.ant-pro-layout'));
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL,
});
try {
  for (const scenario of [
    { layout: 'mix', layer: true, height: 56 },
    { layout: 'mix', zeroRuntime: true, height: 68 },
    { layout: 'top', height: 56 },
    { layout: 'top', zeroRuntime: true, height: 68, popup: '#782c91' },
  ]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 920 },
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<style>body{margin:0}</style><div id="app"></div>',
      }),
    );
    await page.goto('http://localhost/');
    if (scenario.zeroRuntime) await page.addStyleTag({ content: css });
    await page.evaluate((value) => {
      window.scenario = value;
    }, scenario);
    await page.addScriptTag({ content: js });
    const header = page.getByTestId('pro-layout-header');
    await header.waitFor();
    assert.equal(
      await header.evaluate((el) => getComputedStyle(el).height),
      scenario.height + 'px',
    );
    assert.equal(
      await header.evaluate((el) => getComputedStyle(el).backgroundColor),
      'rgb(47, 84, 235)',
    );
    if (scenario.layer) {
      const styles = await page.locator('style').allTextContents();
      assert(styles.some((value) => value.includes('@layer antd-pro{')));
      assert(!styles.some((value) => value.includes('@layer antd{')));
    }
    if (scenario.layout === 'mix') {
      const sider = page.getByTestId('pro-layout-sider');
      assert.equal(
        await sider.evaluate((el) => getComputedStyle(el).position),
        'fixed',
      );
      assert.equal((await sider.boundingBox()).y, scenario.height);
      assert.equal(
        (await page.locator('.ant-pro-layout-container').boundingBox()).x,
        280,
      );
    } else {
      await page.locator('.ant-menu-submenu-title').first().hover();
      const list = page
        .locator('.ant-menu-submenu-popup .ant-menu-sub')
        .first();
      await list.waitFor();
      assert.equal(
        await list.evaluate((el) => getComputedStyle(el).backgroundColor),
        scenario.popup ? 'rgb(120, 44, 145)' : 'rgb(47, 84, 235)',
      );
    }
    assert.deepEqual(errors, []);
    console.log('Layout checked', scenario);
    await page.close();
  }
} finally {
  await browser.close();
}
