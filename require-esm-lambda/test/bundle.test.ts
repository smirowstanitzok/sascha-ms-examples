// test/bundle.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { buildSync } from 'esbuild';

const root = path.join(__dirname, '..', '..');
const outfile = path.join(root, '.bundle', 'handler-require.js');

test('bundled with esbuild, the handler needs no require(esm) at runtime', () => {
  // Similar to what Serverless Framework v4 does by default: format cjs, bundle true.
  buildSync({
    entryPoints: [path.join(root, 'src', 'handler-require.ts')],
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'cjs',
    external: ['@aws-sdk/*'],
    outfile,
  });
  const script = `
    require(${JSON.stringify(outfile)})
      .handler({ queryStringParameters: { hours: '2', tariff: 'cargo' } })
      .then((r) => console.log(r.body));
  `;
  const r = spawnSync(process.execPath, ['--no-experimental-require-module', '-e', script], {
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '{"tariff":"cargo","priceInCents":1600}');
});
