// Copies the stylesheet into dist so it can be exported as `@tourvane/core/styles.css`.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(resolve(root, 'dist'), { recursive: true });
copyFileSync(resolve(root, 'src/styles/tourvane.css'), resolve(root, 'dist/tourvane.css'));
