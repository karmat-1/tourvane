import { defineConfig } from 'vite';

// GitHub Pages serves the site from /tourvane/; set BASE_PATH=/tourvane/ when building for it.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  server: { port: 5174, strictPort: true },
  preview: { port: 4400, strictPort: true },
});
