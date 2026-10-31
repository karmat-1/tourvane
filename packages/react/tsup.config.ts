import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts' },
  format: ['esm', 'cjs'],
  dts: { compilerOptions: { ignoreDeprecations: '6.0' } },
  sourcemap: true,
  clean: true,
  target: 'es2020',
  // React and Tourvane core come from the consumer; never bundle a second copy.
  external: ['react', 'react-dom', 'react/jsx-runtime', '@tourvane/core'],
  // Hooks and providers are client code; this lets Next.js server components import them.
  banner: { js: "'use client';" },
});
