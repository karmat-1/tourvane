// Measures what consumers actually ship: each scenario is bundled from the packed tarballs
// (installed by `pnpm pack:check` into .pack/consumer) with esbuild, minified and tree shaken,
// and reported raw and gzipped. Framework runtimes are external.
import { build } from 'esbuild';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve(import.meta.dirname, '..');
const consumer = join(root, '.pack/consumer');
if (!existsSync(join(consumer, 'node_modules/@tourvane/core'))) {
  console.error('Run `pnpm pack:check` first; sizes are measured from the packed tarballs.');
  process.exit(1);
}
const scenarios = [
  [
    'createTour (engine + DOM renderer + Floating UI)',
    `export { createTour } from '@tourvane/core';`,
  ],
  [
    'createHeadlessTour only (no DOM renderer)',
    `export { createHeadlessTour } from '@tourvane/core';`,
  ],
  ['one built-in icon', `export { chart } from '@tourvane/core/icons';`],
  ['all built-in icons', `export { builtinIcons } from '@tourvane/core/icons';`],
  ['@tourvane/react (plus core it uses)', `export * from '@tourvane/react';`],
  ['@tourvane/vue (plus core it uses)', `export * from '@tourvane/vue';`],
];

const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
const rows = [];
for (const [name, contents] of scenarios) {
  const result = await build({
    stdin: { contents, resolveDir: consumer, loader: 'js' },
    absWorkingDir: consumer,
    bundle: true,
    minify: true,
    write: false,
    format: 'esm',
    platform: 'browser',
    external: ['react', 'react-dom', 'react/jsx-runtime', 'vue'],
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  const code = result.outputFiles[0].contents;
  rows.push([name, kb(code.length), kb(gzipSync(code).length)]);
}
const css = readFileSync(join(consumer, 'node_modules/@tourvane/core/dist/tourvane.css'));
rows.push(['styles.css', kb(css.length), kb(gzipSync(css).length)]);

const width = Math.max(...rows.map((r) => r[0].length));
console.log(`${'Scenario'.padEnd(width)}  ${'min'.padStart(9)}  ${'gzip'.padStart(9)}`);
for (const [name, min, gz] of rows)
  console.log(`${name.padEnd(width)}  ${min.padStart(9)}  ${gz.padStart(9)}`);
