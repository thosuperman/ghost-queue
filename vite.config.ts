import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { outDir: 'dist', target: 'es2022', rollupOptions: { input: ['index.html', 'board.html'] } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
