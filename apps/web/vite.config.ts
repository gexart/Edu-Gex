import path from 'node:path';
import tailwind from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
  ],
  resolve: {
    alias: {
      '@edugex/ui/styles.css': path.resolve(__dirname, '../../packages/ui/src/styles.css'),
      '@edugex/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@edugex/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
});
