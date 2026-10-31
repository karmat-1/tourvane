import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // In this monorepo the Tourvane packages are symlinked from ../../packages; letting
  // Turbopack see the workspace root allows it to follow them. Not needed in a normal app.
  turbopack: { root: resolve(dirname(fileURLToPath(import.meta.url)), '../..') },
};

export default nextConfig;
