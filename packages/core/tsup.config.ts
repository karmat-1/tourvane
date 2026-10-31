import { defineConfig } from 'tsup';

export default defineConfig([
  {
    // Library build: ESM for bundlers and modern runtimes, CJS for older Node/Jest consumers.
    entry: { index: 'src/index.ts', icons: 'src/icons/index.ts' },
    format: ['esm', 'cjs'],
    // tsup's declaration bundler sets the deprecated `baseUrl`; TypeScript 6 requires opting in.
    dts: { compilerOptions: { ignoreDeprecations: '6.0' } },
    sourcemap: true,
    clean: true,
    treeshake: true,
    splitting: true,
    target: 'es2020',
    external: ['@floating-ui/dom'],
  },
  {
    // Script tag build for CDN use: exposes `window.Tourvane`, bundles Floating UI.
    entry: { tourvane: 'src/global.ts' },
    format: ['iife'],
    globalName: 'Tourvane',
    minify: true,
    sourcemap: true,
    target: 'es2020',
    noExternal: ['@floating-ui/dom'],
    outExtension: () => ({ js: '.global.js' }),
  },
]);
