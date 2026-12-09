import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: {
    binary: 'src/binary.ts',
    xJsonLines: 'src/x-jsonlines.ts',
  },
  format: ['esm'],
  dts: true,
  sourcemap: true,
  clean: true,
  minify: true,
  platform: 'neutral',
  fixedExtension: false,
  external: ['@aduce/aduce'],
});
