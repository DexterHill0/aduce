import { readdirSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// One project per package, so a new package is picked up without editing this file.
const packages = readdirSync('packages', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

export default defineConfig({
  // Reads each package's tsconfig `paths`, so `@aduce/aduce` resolves to source and tests need no
  // build first.
  resolve: { tsconfigPaths: true },
  test: {
    projects: packages.map((name) => ({
      test: {
        name,
        root: `packages/${name}`,
        include: ['src/**/*.test.ts'],
        // `*.test-d.ts` files are type tests. They are checked by `tsc` against the package's own
        // tsconfig and never executed.
        typecheck: {
          enabled: true,
          include: ['src/**/*.test-d.ts'],
          tsconfig: './tsconfig.json',
        },
      },
    })),
  },
});
