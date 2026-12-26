const { proComponentsLocales } = require('./index.cjs');

module.exports = function localeLoader(source) {
  if (
    !/(?:intlMap|intlRuntime|defaultMessages|fieldLocale|messages)\.js$/.test(
      this.resourcePath,
    )
  )
    return source;
  return (
    proComponentsLocales(this.getOptions()).load(this.resourcePath) ?? source
  );
};
