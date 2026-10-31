// The no-build page (public/cdn.html) loads the script tag build exactly as a CDN would serve it.
// Here it is copied from the installed package instead of fetched from unpkg/jsDelivr.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const dist = join(dirname(require.resolve('@tourvane/core/package.json')), 'dist');
mkdirSync('public/vendor', { recursive: true });
copyFileSync(join(dist, 'tourvane.global.js'), 'public/vendor/tourvane.global.js');
copyFileSync(join(dist, 'tourvane.css'), 'public/vendor/tourvane.css');
