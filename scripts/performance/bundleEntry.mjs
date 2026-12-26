import { build } from 'esbuild';
import assert from 'node:assert/strict';

// Splitting can emit orphan chunks for dynamic imports in unused exports.
// Count only the graph reachable from the entry, including shared chunks.
export async function bundleEntry(contents, { minify = false } = {}) {
  const {
    metafile: { outputs },
  } = await build({
    stdin: { contents, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    packages: 'external',
    minify,
    metafile: true,
    outdir: 'out',
    write: false,
  });
  const main = Object.keys(outputs).find((file) => file.endsWith('stdin.js'));
  assert(main, 'Missing entry output');

  function collect(includeAsync) {
    const files = new Set();
    const modules = new Set();
    let bytes = 0;
    function visit(file) {
      if (files.has(file)) return;
      files.add(file);
      const output = outputs[file];
      bytes += output.bytes;
      for (const input of Object.keys(output.inputs)) modules.add(input);
      for (const dependency of output.imports) {
        if (dependency.external) continue;
        if (includeAsync || dependency.kind === 'import-statement')
          visit(dependency.path);
      }
    }
    visit(main);
    return { bytes, modules: [...modules], files };
  }

  const initial = collect(false);
  const all = collect(true);
  return {
    bytes: initial.bytes,
    modules: initial.modules,
    allBytes: all.bytes,
    allModules: all.modules,
    chunks: all.files.size - initial.files.size,
    css: outputs[outputs[main].cssBundle]?.bytes ?? 0,
  };
}
