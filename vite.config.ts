import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [tailwindcss()],
  base: './',
  resolve: {
    alias: {
      '@core': resolve(__dirname, 'src/core'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});
