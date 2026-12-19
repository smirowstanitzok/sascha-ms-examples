// scripts/build.mjs
import { build } from 'esbuild';

// "node scripts/build.mjs --no-banner" reproduces the "Dynamic require" error
const withBanner = !process.argv.includes('--no-banner');

await build({
  entryPoints: ['src/handler.ts'],
  outfile: 'dist/index.mjs',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  mainFields: ['module', 'main'],
  external: ['@aws-sdk/*'],
  banner: withBanner
    ? { js: "import { createRequire as topLevelCreateRequire } from 'node:module'; const require = topLevelCreateRequire(import.meta.url);" }
    : {},
  logLevel: 'info',
});
