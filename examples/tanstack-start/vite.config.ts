import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { port: 4308 },
  preview: { port: 4308 },
  // tanstackStart() must come before react().
  plugins: [tanstackStart(), react()],
});
