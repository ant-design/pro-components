import assert from 'node:assert/strict';
import { bundleEntry as bundleSource } from './performance/bundleEntry.mjs';

const text = await bundleSource(
  "import { FieldText } from './src/field'; export { FieldText };",
);
const proField = await bundleSource(
  "import { ProField } from './src/field'; export { ProField };",
);
const proTable = await bundleSource(
  "import { ProTable } from './src/index'; export { ProTable };",
);
const singleLocale = await bundleSource(
  "import { frFRIntl } from './src/provider/intl'; export { frFRIntl };",
);
const provider = await bundleSource(
  "import { ProConfigProvider } from './src/provider'; export { ProConfigProvider };",
);
const providerWithSingleLocale = await bundleSource(
  "import { ProConfigProvider } from './src/provider'; import { frFRIntl } from './src/provider/intl'; export { ProConfigProvider, frFRIntl };",
);
const proLayout = await bundleSource(
  "import { ProLayout } from './src/layout'; export { ProLayout };",
);
const settingDrawer = await bundleSource(
  "import { SettingDrawer } from './src/layout'; export { SettingDrawer };",
);
const textOnlyProField = await bundleSource(`
  import React from 'react';
  import { createProField, FieldText } from './src/field';
  export const TextOnlyProField = createProField((text, _valueType, props) =>
    <FieldText {...props} text={String(text)} />
  );
`);

assert(!text.modules.includes('src/field/AllProField.tsx'));
assert(
  !text.modules.some(
    (module) =>
      module.startsWith('src/field/components/') &&
      !module.startsWith('src/field/components/Text/'),
  ),
  'Importing FieldText must not retain unrelated field components',
);
assert(!textOnlyProField.modules.includes('src/field/AllProField.tsx'));
assert(!textOnlyProField.modules.includes('src/field/initDayjs.ts'));
assert(proField.chunks > 0, 'ProField value types must be split into chunks');
assert(proTable.chunks > 0, 'ProTable value types must be split into chunks');
assert(
  singleLocale.bytes < 10_000,
  'Importing one locale must not retain the full locale registry',
);
assert(
  proTable.modules.filter((module) =>
    module.startsWith('src/field/components/'),
  ).length < 10,
  'ProTable must not eagerly retain all field components',
);
assert(
  !proField.modules.some(
    (module) =>
      module.startsWith('src/field/components/') &&
      !module.startsWith('src/field/components/Text/') &&
      module !== 'src/field/components/IndexColumn/index.tsx',
  ),
  'The initial ProField bundle must not retain lazy value types',
);
assert(
  proField.allModules.includes('src/field/initDayjs.ts'),
  'Date fields must retain dayjs plugin initialization',
);
assert(
  !textOnlyProField.modules.some(
    (module) =>
      module.startsWith('src/field/components/') &&
      !module.startsWith('src/field/components/Text/'),
  ),
  'A scoped ProField must only retain selected field components',
);

for (const [name, bundle] of [
  ['FieldText', text],
  ['ProField', proField],
  ['TextOnlyProField', textOnlyProField],
]) {
  assert(
    !bundle.modules.includes('src/provider/intl.ts'),
    `${name} must not retain the full locale registry`,
  );
  assert(
    !bundle.modules.some(
      (module) =>
        module.startsWith('src/provider/locale/') &&
        module !== 'src/provider/locale/zh_CN.tsx',
    ),
    `${name} must not retain unused locale modules`,
  );
  console.log(`${name}: ${bundle.bytes} initial bytes`);
}

const runtimeLocaleModules = new Set([
  'src/provider/locale/zh_CN.tsx',
  'src/provider/locale/zh_TW.tsx',
  'src/provider/locale/en_US.tsx',
  'src/provider/locale/en_GB.tsx',
  'src/provider/locale/it_IT.tsx',
  'src/provider/locale/ko_KR.tsx',
  'src/provider/locale/ru_RU.tsx',
]);

for (const [name, bundle] of [
  ['ProConfigProvider', provider],
  ['ProLayout', proLayout],
  ['ProTable', proTable],
]) {
  assert(
    !bundle.modules.includes('src/provider/intlRegistry.ts'),
    `${name} must not retain the full locale registry`,
  );
  assert(
    !bundle.modules.includes('src/provider/intlInstances.ts'),
    `${name} must not retain every locale instance`,
  );
  assert(
    !bundle.modules.some(
      (module) =>
        module.startsWith('src/provider/locale/') &&
        !runtimeLocaleModules.has(module),
    ),
    `${name} must only retain the automatic runtime locales`,
  );
  console.log(`${name}: ${bundle.bytes} initial bytes`);
}

assert(
  providerWithSingleLocale.modules.includes('src/provider/locale/fr_FR.tsx'),
  'An explicitly imported locale must be retained',
);
assert(
  !providerWithSingleLocale.modules.some(
    (module) =>
      module.startsWith('src/provider/locale/') &&
      module !== 'src/provider/locale/fr_FR.tsx' &&
      !runtimeLocaleModules.has(module),
  ),
  'Importing one explicit locale must not retain the other locales',
);
console.log(
  `ProConfigProvider with frFRIntl: ${providerWithSingleLocale.bytes} initial bytes`,
);

assert(
  !proLayout.modules.some((module) => module.startsWith('src/layout/locales/')),
  'ProLayout without SettingDrawer must not retain SettingDrawer locales',
);
assert(
  settingDrawer.modules.some((module) =>
    module.startsWith('src/layout/locales/'),
  ),
  'SettingDrawer must retain its locale messages',
);
console.log(`SettingDrawer: ${settingDrawer.bytes} initial bytes`);
