import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');

describe('documentation links', () => {
  it('🐛 #9632 keeps valueEnum links on the generated schema-form page', () => {
    const files = [
      'site/zh-CN/components/table/index.mdx',
      'site/en-US/components/table/index.mdx',
      'site/zh-CN/components/list.mdx',
      'site/en-US/components/list.mdx',
    ];
    const docs = files
      .map((file) => fs.readFileSync(path.join(root, file), 'utf8'))
      .join('\n');

    expect(docs).not.toContain('/components/schema#valueenum');
    expect(docs).toContain('/components/schema-form#valueenum');
    expect(docs).toContain('/en-US/components/schema-form#valueenum');
  });
});

describe('ProLayout documentation (#9787)', () => {
  it.each(['zh-CN', 'en-US'])(
    'isolates the %s navigation demo from the API table',
    (locale) => {
      const doc = fs.readFileSync(
        path.join(root, 'site', locale, 'components/layout/index.mdx'),
        'utf8',
      );
      const demo = doc
        .split('\n')
        .find((line) => line.includes('demos/layout/nav-theme.tsx'));
      expect(demo).toContain('preview="iframe-follow"');
      expect(doc).toMatch(/^\| navTheme +\|.*realDark/m);
    },
  );
});
