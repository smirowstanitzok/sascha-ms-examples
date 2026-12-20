// test/require-esm.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const dist = path.join(__dirname, '..', 'src');

// Loads a handler in its own Node process and invokes it once.
function run(file: string, flags: string[] = []) {
  const script = `
    require(${JSON.stringify(path.join(dist, file))})
      .handler({ queryStringParameters: { hours: '6', tariff: 'ebike' } })
      .then((r) => console.log(JSON.stringify(r)))
      .catch((e) => { console.error(e.code ?? e.message); process.exit(1); });
  `;
  return spawnSync(process.execPath, [...flags, '-e', script], { encoding: 'utf8' });
}

test('require(esm) works when Node.js does not disable it', () => {
  const r = run('handler-require.js');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /"priceInCents\\":3250/);
});

test('the Lambda flag for Node.js 22/24 leads to ERR_REQUIRE_ESM', () => {
  const r = run('handler-require.js', ['--no-experimental-require-module']);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ERR_REQUIRE_ESM/);
});

test('dynamic import() also works with the Lambda flag', () => {
  const r = run('handler-import.js', ['--no-experimental-require-module']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /"priceInCents\\":3250/);
});

test('top-level await in the package leads to ERR_REQUIRE_ASYNC_MODULE', () => {
  const r = run('handler-tla.js');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ERR_REQUIRE_ASYNC_MODULE/);
});

test('check handler reports the runtime capability', async () => {
  const { handler } = await import('../src/check.js');
  const info = await handler();
  assert.equal(typeof info.requireModule, 'boolean');
  assert.equal(info.node, process.versions.node);
});
