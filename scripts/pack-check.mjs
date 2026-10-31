// Release dry run: packs every public package exactly as `pnpm publish` would, lints the
// tarballs, installs them into a fresh project outside the workspace and imports them the way
// consumers do (ESM, CJS, TypeScript with bundler and node16 resolution). Publishes nothing.
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = join(root, '.pack');
const packages = ['core', 'react', 'vue'];
const run = (cmd, cwd = root) => {
  console.log(`\n$ ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit', shell: true });
};

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

for (const name of packages) {
  const dir = join(root, 'packages', name);
  run(`pnpm pack --pack-destination "${out}"`, dir);
}
const tarballs = Object.fromEntries(
  packages.map((name) => [name, readdirSync(out).find((f) => f.startsWith(`tourvane-${name}-`))]),
);

for (const [name, file] of Object.entries(tarballs)) {
  run(`tar -tzf "${file}"`, out);
  run(`npx publint "${join(root, 'packages', name)}" --strict`);
  // The React and Vue adapters are ESM first; their CJS builds are for older tooling only.
  run(`npx attw "${file}" --profile node16 --exclude-entrypoints styles.css`, out);
}

// A consumer project that knows nothing about the workspace.
const consumer = join(out, 'consumer');
mkdirSync(consumer, { recursive: true });
writeFileSync(
  join(consumer, 'package.json'),
  JSON.stringify(
    {
      name: 'tourvane-consumer',
      private: true,
      type: 'module',
      dependencies: {
        '@tourvane/core': `file:../${tarballs.core}`,
        '@tourvane/react': `file:../${tarballs.react}`,
        '@tourvane/vue': `file:../${tarballs.vue}`,
        react: '19.3.1',
        'react-dom': '19.3.1',
        vue: '3.5.44',
      },
      devDependencies: { typescript: '6.0.3', '@types/react': '19.3.0' },
    },
    null,
    2,
  ),
);
run('npm install --no-audit --no-fund --loglevel=error', consumer);

writeFileSync(
  join(consumer, 'esm.mjs'),
  `import { createTour, createHeadlessTour, TourvaneError } from '@tourvane/core';
import { builtinIcons } from '@tourvane/core/icons';
import { useCreateTour, TourProvider } from '@tourvane/react';
import { useCreateTour as useVueTour, vTour } from '@tourvane/vue';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const css = require.resolve('@tourvane/core/styles.css');
const tour = createTour({ id: 'c', steps: [{ id: 'a', content: { title: 'A' } }] });
if (await tour.start()) throw new Error('start() must refuse to run without a DOM');
for (const v of [createHeadlessTour, TourvaneError, useCreateTour, TourProvider, useVueTour, vTour.mounted])
  if (typeof v !== 'function') throw new Error('missing export');
if (Object.keys(builtinIcons).length < 10) throw new Error('icons missing');
console.log('ESM ok, stylesheet at', css);
`,
);
writeFileSync(
  join(consumer, 'cjs.cjs'),
  `const core = require('@tourvane/core');
const icons = require('@tourvane/core/icons');
const react = require('@tourvane/react');
const vue = require('@tourvane/vue');
if (typeof core.createTour !== 'function' || !icons.chart || typeof react.useTour !== 'function' || typeof vue.useTour !== 'function')
  throw new Error('CJS exports missing');
console.log('CJS ok');
`,
);
writeFileSync(
  join(consumer, 'types.ts'),
  `import { createTour, type TourStep, type Tour } from '@tourvane/core';
import { chart } from '@tourvane/core/icons';
import type { ReactTourStep } from '@tourvane/react';
import type { VueTourStep } from '@tourvane/vue';
const steps: TourStep[] = [
  { id: 'a', target: '#a', content: { title: 'A', icon: chart }, indicator: { type: 'number' } },
  { id: 'b', content: { pages: [{ title: 'One' }, { title: 'Two' }] } },
];
// @ts-expect-error indicator type is a discriminated union
const bad: TourStep = { id: 'x', target: '#x', indicator: { type: 'nope' } };
const tour: Tour = createTour({ id: 't', steps });
tour.on('stepChange', ({ to }) => to.id.toUpperCase());
export const r: ReactTourStep = { id: 'r', content: { title: 'R', body: null } };
export const v: VueTourStep = { id: 'v', content: { title: 'V', body: { slot: 's' } } };
export { bad };
`,
);
for (const moduleResolution of ['bundler', 'node16']) {
  const config = `tsconfig.${moduleResolution}.json`;
  writeFileSync(
    join(consumer, config),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        skipLibCheck: false,
        types: [],
        lib: ['es2022', 'dom'],
        module: moduleResolution === 'bundler' ? 'esnext' : 'node16',
        moduleResolution,
        jsx: 'react-jsx',
      },
      files: ['types.ts'],
    }),
  );
  run(`npx tsc -p ${config}`, consumer);
}
run('node esm.mjs', consumer);
run('node cjs.cjs', consumer);
console.log('\nPack check passed: tarballs are in .pack/ (nothing was published).');
