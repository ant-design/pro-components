#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { readFileSync } from 'node:fs';
import { z } from 'zod';

const read = (file) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const { name, version } = read('./package.json');
const { version: libraryVersion, pages, sources } = read('./dist/catalog.json');
const server = new McpServer({ name, version });
const annotations = { readOnlyHint: true, openWorldHint: false };
const locale = z.enum(['zh-CN', 'en-US']).default('zh-CN');
const component = z
  .string()
  .trim()
  .min(1)
  .describe('Component name or page slug from pro_list');
const result = (text, isError = false) => ({
  content: [{ type: 'text', text }],
  isError,
});

server.registerTool(
  'pro_list',
  {
    description: 'List documented Pro Components and their page slugs.',
    annotations,
    inputSchema: { locale },
  },
  ({ locale }) =>
    result(
      [
        `@ant-design/pro-components ${libraryVersion}`,
        ...pages[locale].map(
          (p) => `${p.slug}: ${p.names.join(', ')} (${p.title})`,
        ),
      ].join('\n'),
    ),
);

function pageTool(name, description, extra, render) {
  server.registerTool(
    name,
    {
      description,
      annotations,
      inputSchema: { component, locale, ...extra },
    },
    (args) => {
      const page = pages[args.locale].find((p) =>
        [p.slug, ...p.names].some(
          (n) => n.toLowerCase() === args.component.toLowerCase(),
        ),
      );
      if (!page)
        return result(
          'Unknown component. See pro_list for supported names.',
          true,
        );
      const text = render(page, args);
      if (!text)
        return result(
          'No matching entry on this page. Check pro_doc or list demos with pro_demo.',
          true,
        );
      return result(
        `@ant-design/pro-components ${libraryVersion} · ${page.file}\n\n${text}`,
      );
    },
  );
}

pageTool(
  'pro_doc',
  'Read the full Markdown documentation for a component page.',
  {},
  (page) => page.doc,
);

pageTool(
  'pro_info',
  'Read API tables, optionally filtering by property name. Related components may share a page.',
  { prop: z.string().trim().min(1).optional() },
  ({ doc, fieldSections }, { prop, component }) => {
    const sections = doc.split(/(?=^#{1,6} )/m);
    const name = Object.keys(fieldSections).find(
      (key) => key.toLowerCase() === component.toLowerCase(),
    );
    const field =
      name &&
      sections.find(
        (section) => section.split('\n')[0] === '### ' + fieldSections[name],
      );
    // Field pages share an API table. Some individual fields only have prose.
    const scope = field
      ? sections.filter(
          (section) =>
            section === field ||
            /^### (通用的属性|Generic properties)$/m.test(section),
        )
      : sections;
    const tables = [];
    for (const section of scope) {
      if (section === field && !prop) {
        tables.push(section.trim());
        continue;
      }
      for (const [table] of section.matchAll(
        /^\|.*\n\|[ :|-]+\n(?:\|.*(?:\n|$))+/gm,
      )) {
        const [header, divider, ...rows] = table.trim().split('\n');
        const matches = rows.filter(
          (row) =>
            !prop ||
            row.split('|')[1].toLowerCase().includes(prop.toLowerCase()),
        );
        if (matches.length)
          tables.push(
            [section.split('\n')[0], header, divider, ...matches].join('\n'),
          );
      }
    }
    return tables.join('\n\n') || (!prop && doc);
  },
);

pageTool(
  'pro_demo',
  'List demo IDs for a component page or read the TSX source for one ID.',
  { id: z.string().trim().min(1).optional() },
  ({ demos }, { id }) => {
    if (!id)
      return demos
        .map(([key, title]) => (key === title ? key : key + ' — ' + title))
        .join('\n');
    if (!demos.some(([key]) => key === id)) return;
    return 'demos/' + id + '\n\n```tsx\n' + sources[id] + '\n```';
  },
);

await server.connect(new StdioServerTransport());
