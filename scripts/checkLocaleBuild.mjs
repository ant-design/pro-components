import loader from '@ant-design/pro-components/locale-loader';
import { proComponentsLocales } from '@ant-design/pro-components/locale-plugin';
import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'vite';

const entry = 'scripts/fixtures/locale-entry.mjs';
async function bundle(locale) {
  const plugin = proComponentsLocales({ locale });
  const result = await build({
    configFile: false,
    logLevel: 'error',
    plugins: [plugin],
    build: {
      write: false,
      lib: { entry, formats: ['es'] },
    },
  });
  const [chunk] = result[0].output;
  const files = Object.keys(chunk.modules).map((id) =>
    id.replaceAll('\\', '/'),
  );
  const resources = files.filter((id) =>
    /\/provider\/locale\/|\/layout\/locales\/[^/]+\/settingDrawer/.test(id),
  );
  const app = await import(
    `data:text/javascript;base64,${Buffer.from(chunk.code).toString('base64')}`
  );
  for (const module of [
    'provider/intlMap',
    'provider/intlRuntime',
    'provider/defaultMessages',
    'field/internal/fieldLocale',
    'layout/locales/messages',
  ]) {
    const resourcePath = path.resolve(`es/${module}.js`);
    const source = loader.call(
      { resourcePath, getOptions: () => ({ locale }) },
      'original',
    );
    assert.notEqual(source, 'original');
    assert.equal(source, plugin.load(resourcePath));
  }
  console.log(
    locale,
    app.intlMapKeys,
    resources.map((id) => path.basename(id)),
  );
  return { app, resources };
}

for (const locale of [false, 'zh-CN', ['zh-CN', 'en-US'], 'en-US', 'fr-FR']) {
  const { app, resources } = await bundle(locale);
  const expected = locale === false ? ['zh-CN'] : [locale].flat();
  assert.deepEqual(app.intlMapKeys, expected);
  assert.deepEqual(Object.keys(app.fieldIntlMap), expected);
  assert.deepEqual(
    resources
      .filter((id) => id.includes('/provider/locale/'))
      .map((id) => path.basename(id, '.js').replace('_', '-'))
      .sort(),
    [...expected].sort(),
  );
  assert.equal(
    app.getRuntimeIntl('unknown').locale,
    expected[0].replace('-', '_'),
  );
  assert.equal(
    app.findFieldLocaleKey('en_US'),
    expected.includes('en-US') ? 'en-US' : expected[0],
  );
  const fallback = app.getRuntimeIntl();
  assert.equal(app.getMoneyIntl(fallback), fallback);
  const explicit = { ...fallback, locale: 'fr_FR' };
  assert.equal(app.getMoneyIntl(explicit, 'fr-FR'), explicit);
  assert.equal(app.getMoneyIntl(fallback, 'fr-FR'), app.fieldIntlMap['fr-FR']);
  assert.equal(app.getMoneyIntl(fallback, 'en_US'), app.fieldIntlMap['en-US']);
  const drawer = resources
    .filter((id) => id.includes('/layout/locales/'))
    .map((id) => id.split('/').at(-2));
  assert.deepEqual(
    drawer.sort(),
    expected.filter((key) => key !== 'fr-FR').sort(),
  );
  assert.equal(
    app.gLocaleObject()['app.setting.pagestyle'],
    locale === 'fr-FR'
      ? undefined
      : locale === 'en-US'
        ? 'Page style setting'
        : '整体风格设置',
  );
}
assert.throws(() => proComponentsLocales({ locale: 'xx-XX' }), /Unknown/);
assert.throws(() => proComponentsLocales({ locale: [] }), /at least one/);
