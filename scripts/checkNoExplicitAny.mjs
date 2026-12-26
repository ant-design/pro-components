import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const script = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(script), '..');

// An identifier such as expect.any, a string, and an AnyKeyword are different AST nodes.
export function findExplicitAny(file, source, lineOffset = 0, scriptKind) {
  if (!source.includes('any')) return [];
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    false,
    scriptKind,
  );
  const violations = [];
  function visit(node) {
    if (node.kind === ts.SyntaxKind.AnyKeyword) {
      const { line, character } = tree.getLineAndCharacterOfPosition(
        node.getStart(tree),
      );
      violations.push(
        path.relative(root, file) +
          ':' +
          (lineOffset + line + 1) +
          ':' +
          (character + 1),
      );
    }
    ts.forEachChild(node, visit);
    node.jsDoc?.forEach(visit);
  }
  visit(tree);
  return violations;
}

function checkRepository() {
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    },
  ).split('\0');
  const violations = [];
  let checked = 0;
  for (const relative of files) {
    if (!/\.(?:[cm]?[jt]sx?|mdx?)$/iu.test(relative)) continue;
    const file = path.join(root, relative);
    if (!fs.existsSync(file)) continue;
    const source = fs.readFileSync(file, 'utf8');
    if (/\.mdx?$/iu.test(relative)) {
      const fences =
        /^ *((`|~)\2{2,})[ \t]*(tsx?|typescript)\b[^\n]*\n([\s\S]*?)^ *\1\2*[ \t]*\r?$/gmu;
      for (const match of source.matchAll(fences)) {
        const offset = source.slice(0, match.index).split('\n').length;
        const kind = match[3] === 'tsx' ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
        violations.push(...findExplicitAny(file, match[4], offset, kind));
        checked++;
      }
    } else {
      violations.push(...findExplicitAny(file, source));
      checked++;
    }
  }
  if (violations.length) {
    throw new Error('Explicit any types found at\n' + violations.join('\n'));
  }
  console.log(
    'Checked ' +
      checked +
      ' source files and TypeScript examples for explicit any types.',
  );
}

if (path.resolve(process.argv[1] ?? '') === script) checkRepository();
