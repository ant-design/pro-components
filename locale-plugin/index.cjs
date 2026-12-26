const { existsSync } = require('node:fs');
const path = require('node:path');

const es = path.resolve(__dirname, '../es');

// Replace data modules by their resolved paths, not by rewriting emitted JS.
// Explicit named locale imports remain available and tree-shake independently.
function proComponentsLocales({ locale } = {}) {
  const requested = locale === false ? ['zh-CN'] : [locale].flat();
  if (!requested.length)
    throw new Error('Select at least one ProComponents locale');
  const keys = [
    ...new Set(
      requested.map((value) => {
        const match =
          typeof value === 'string' &&
          /^([a-z]{2})[-_]([a-z]{2})$/i.exec(value);
        if (!match) throw new Error(`Invalid ProComponents locale: ${value}`);
        const key = `${match[1].toLowerCase()}-${match[2].toUpperCase()}`;
        if (
          !existsSync(
            path.join(es, 'provider/locale', key.replace('-', '_') + '.js'),
          )
        ) {
          throw new Error(`Unknown ProComponents locale: ${key}`);
        }
        return key;
      }),
    ),
  ];
  const fallback = keys.includes('zh-CN') ? 'zh-CN' : keys[0];
  // SettingDrawer has fewer translations than the provider.
  const layoutKeys = keys.filter((key) =>
    existsSync(path.join(es, 'layout/locales', key + '.js')),
  );

  function messages(locales, layout) {
    const imports = [];
    const entries = locales.map((key, index) => {
      const name = `messages${index}`;
      const id = key.replace('-', '_');
      const source = layout ? key : `locale/${id}`;
      imports.push(`import ${name} from './${source}.js';`);
      return `'${key}': ${layout ? name : `createIntl('${id}', ${name})`}`;
    });
    if (!layout) imports.push("import { createIntl } from './intlCore.js';");
    return `${imports.join('\n')}
      export const ${layout ? 'locales' : 'intlMap'} = { ${entries.join(',')} };`;
  }

  const modules = new Map([
    [
      'provider/defaultMessages.js',
      `export { default } from './locale/${fallback.replace('-', '_')}.js';`,
    ],
    ['provider/intlMap.js', messages(keys, false)],
    [
      'provider/intlRuntime.js',
      `
      import { intlMap, findIntlKeyByAntdLocaleKey } from './intlRegistry.js';
      export const getRuntimeIntl = locale => intlMap[findIntlKeyByAntdLocaleKey(locale)];
      export const zhCNIntlRuntime = intlMap['zh-CN'] ?? intlMap['${fallback}'];`,
    ],
    [
      'field/internal/fieldLocale.js',
      `
      import { intlMap, findIntlKeyByAntdLocaleKey } from '../../provider/intlRegistry.js';
      export { intlMap as fieldIntlMap, findIntlKeyByAntdLocaleKey as findFieldLocaleKey };
      // Don't attach the fallback locale's currency to a different region.
      export function getMoneyIntl(intl, locale) {
        if (!locale) return intl;
        const requested = locale.replace('_', '-').toLowerCase();
        if (intl.locale.replace('_', '-').toLowerCase() === requested) return intl;
        const key = findIntlKeyByAntdLocaleKey(locale);
        return key.toLowerCase() === requested ? intlMap[key] : undefined;
      }`,
    ],
    ['layout/locales/messages.js', messages(layoutKeys, true)],
  ]);

  return {
    name: 'pro-components-locales',
    enforce: 'pre',
    config() {
      const pkg = '@ant-design/pro-components';
      return { optimizeDeps: { exclude: [pkg] }, ssr: { noExternal: [pkg] } };
    },
    load(id) {
      if (id.startsWith('\0')) return null;
      const file = path
        .relative(es, id.split('?')[0])
        .split(path.sep)
        .join('/');
      return modules.get(file) ?? null;
    },
  };
}

exports.proComponentsLocales = proComponentsLocales;
