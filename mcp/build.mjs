import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

// Only the build reads repository files. Tool arguments never become file paths.
const read = (path) =>
  readFileSync(new URL('../' + path, import.meta.url), 'utf8').replaceAll(
    '\r\n',
    '\n',
  );
const { version } = JSON.parse(read('package.json'));
const sources = {};
const pages = {};
const aliases = {
  'schema-form': ['BetaSchemaForm', 'SchemaForm'],
  'modal-form': ['ModalForm', 'DrawerForm'],
  'query-filter': ['QueryFilter', 'LightFilter', 'CompactFilter'],
  'login-form': ['LoginForm', 'LoginFormPage'],
  group: ['ProFormList', 'ProFormFieldSet'],
  layout: ['ProLayout', 'SettingDrawer'],
};

for (const locale of ['zh-CN', 'en-US']) {
  const root = `site/${locale}/components/`;
  pages[locale] = [];
  for (const entry of readdirSync(new URL('../' + root, import.meta.url), {
    withFileTypes: true,
  })) {
    if (
      entry.name === 'index.mdx' ||
      (!entry.isDirectory() && !entry.name.endsWith('.mdx'))
    )
      continue;
    const slug = entry.name.replace(/\.mdx$/, '');
    const file = entry.isDirectory() ? slug + '/index.mdx' : entry.name;
    const raw = read(root + file);
    const title = raw.match(/^title: (.+)$/m)[1];
    const names = aliases[slug] ?? [title.split(' ')[0]];
    const fieldSections = {};
    if (slug === 'field-set') {
      for (const [, name] of raw.matchAll(/^### (ProForm[\w.]+)$/gm)) {
        fieldSections[name] = name;
      }
      // Compound controls share their parent API unless they have a dedicated heading.
      for (const [name] of raw.matchAll(/ProForm[A-Z]\w*(?:\.[A-Z]\w*)?/g)) {
        const parent = name
          .split('.')[0]
          .replace(
            /^ProFormDate(?:Week|Month|Quarter|Year)RangePicker$/,
            'ProFormDateRangePicker',
          );
        if (fieldSections[parent]) fieldSections[name] ??= parent;
      }
      names.push(...Object.keys(fieldSections));
    }

    const demos = new Map();
    const collect = (markdown) =>
      markdown.replace(
        /^```tsx file="<root>\/demos\/([\w./-]+\.tsx)"(.*)\n```/gm,
        (_, id, meta) => {
          if (id.startsWith('/') || id.split('/').includes('..')) {
            throw new Error('Invalid demo path: ' + id);
          }
          const label = meta.match(/title="([^"]+)"/)?.[1] ?? id;
          demos.set(id, label);
          sources[id] ??= read('demos/' + id);
          return `[${label}](demos/${id})`;
        },
      );
    // Layout and Table keep additional prose, inline code and demos in api.mdx.
    const files = [file];
    if (entry.isDirectory()) files.push(slug + '/api.mdx');
    const doc = files
      .map((path) => (path === file ? raw : read(root + path)))
      .map((source) =>
        collect(source.replace(/^---\n[\s\S]*?\n---\n/, '')).trim(),
      )
      .join('\n\n')
      .replace(/^\|.*$/gm, (row) =>
        row.replace(/ {2,}/g, ' ').replace(/-{4,}/g, '---'),
      );
    pages[locale].push({
      slug,
      names,
      fieldSections,
      title,
      file: files.map((path) => root + path).join(', '),
      doc,
      demos: [...demos],
    });
  }
}

mkdirSync(new URL('./dist/', import.meta.url), { recursive: true });
writeFileSync(
  new URL('./dist/catalog.json', import.meta.url),
  JSON.stringify({ version, pages, sources }),
);
