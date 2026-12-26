import assert from 'node:assert/strict';
import { bundleEntry } from './performance/bundleEntry.mjs';

// Exercise the published ESM barrel. The compiler must preserve pure factory
// annotations, and consumers must still be able to import static styles.
async function measure(name) {
  const result = await bundleEntry(`export { ${name} } from './es/index.js';`, {
    minify: true,
  });
  console.log(
    `${name}: ${result.bytes} initial / ${result.allBytes} reachable bytes`,
  );
  return result.allModules;
}

for (const name of ['merge', 'version', 'useStyle', 'ProCard', 'ProLayout']) {
  const modules = await measure(name);
  assert(
    !modules.some((path) => path.startsWith('es/field/')),
    `${name} unexpectedly includes field code`,
  );
  if (name !== 'ProLayout') {
    assert(
      !modules.includes('es/provider/intlRuntime.js'),
      `${name} includes the locale registry`,
    );
  }
}

const money = await measure('FieldMoney');
assert(money.includes('es/field/components/Money/index.js'));
assert(
  !money.some(
    (path) =>
      path.startsWith('es/field/components/') &&
      !path.startsWith('es/field/components/Money/'),
  ),
  'FieldMoney must only load its own field implementation',
);

const text = await bundleEntry("export { ProFormText } from './es/index.js';", {
  minify: true,
});
assert(!text.modules.includes('es/form/components/Dependency/index.js'));
assert(text.allModules.includes('es/form/components/Dependency/index.js'));

const table = await measure('ProTable');
for (const name of ['StepsForm', 'ModalForm', 'DrawerForm']) {
  assert(
    !table.includes(`es/form/layouts/${name}/index.js`),
    `ProTable includes unused ${name}`,
  );
}
assert(table.includes('es/form/layouts/CompactFilter/index.js'));

const locale = await measure('frFRIntl');
assert.deepEqual(
  locale.filter((path) => path.startsWith('es/provider/locale/')).sort(),
  ['es/provider/locale/fr_FR.js', 'es/provider/locale/zh_CN.js'],
);

const styles = await bundleEntry("import './dist/pro-components.css';");
assert(styles.css, 'The package must preserve explicit CSS imports');
