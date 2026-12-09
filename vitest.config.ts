import { defineConfig } from 'vitest/config';

// '@bfsg/source' makes workspace packages resolve to their TypeScript sources,
// so tests never depend on a previous build.
// The rest mirrors Vite's default server conditions.
const conditions = ['@bfsg/source', 'module', 'node', 'development|production'];

export default defineConfig({
  resolve: { conditions },
  ssr: { resolve: { conditions } },
  test: {
    include: ['packages/*/src/**/*.test.ts', 'apps/*/src/**/*.test.ts'],
    testTimeout: 30_000,
  },
});
