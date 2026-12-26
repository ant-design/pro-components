// Run after building. Compare medians on the same machine and Node version.
import { createRequire } from 'node:module';
import React from 'react';
import { renderToString } from 'react-dom/server';

const require = createRequire(import.meta.url);
const { ConfigProvider } = require('antd');
const { ProConfigProvider, useStyle } = require('../../lib/provider/index.js');
const h = React.createElement;
let calls = 0;
function Widget() {
  const { hashId } = useStyle('SampleWidget', (t) => ({
    '.sample': { color: t.colorPrimary },
  }));
  return h('div', { className: hashId });
}
const components = Array.from({ length: 500 }, (_, i) => h(Widget, { key: i }));
const instrumentedToken = {
  components: {
    Card: {
      bodyPadding: 12,
      toJSON() {
        calls++;
        return { bodyPadding: 12 };
      },
    },
  },
};
for (const zeroRuntime of [false, true]) {
  const app = h(
    ConfigProvider,
    { theme: { hashed: false, zeroRuntime, cssVar: { key: 'scope' } } },
    h(ProConfigProvider, { token: instrumentedToken }, components),
  );
  renderToString(app);
  const times = [];
  for (let i = 0; i < 7; i++) {
    calls = 0;
    const start = performance.now();
    renderToString(app);
    times.push(Math.round(performance.now() - start));
  }
  console.log({
    zeroRuntime,
    times,
    median: times.sort((a, b) => a - b)[3],
    serializations: calls,
  });
}
