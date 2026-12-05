// test/safe-fetch.test.ts
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { isBlockedAddress } from '../src/net/blocked';
import { createGuardedDispatcher, guardedLookup, BlockedAddressError } from '../src/net/guarded-dispatcher';
import { assertSafeUrl, safeFetch, UnsafeFetchError } from '../src/net/safe-fetch';
import { runFetchUrlTool } from '../src/tools/fetch-url-tool';

test('blocks internal addresses', () => {
  for (const a of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '100.64.0.1']) {
    assert.equal(isBlockedAddress(a), true, a);
  }
  for (const a of ['93.184.216.34', '2606:4700::1111']) {
    assert.equal(isBlockedAddress(a), false, a);
  }
});

test('rejects dangerous URL shapes', () => {
  const bad = [
    'file:///etc/passwd',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://[::ffff:169.254.169.254]/',
    'https://user:pw@example.org/',
    'https://example.org:9001/',
    'gopher://example.org/',
  ];
  for (const u of bad) assert.throws(() => assertSafeUrl(u, [80, 443]), UnsafeFetchError, u);
  assert.throws(() => assertSafeUrl('https://evil.example/', [443], undefined, ['openlibrary.org']), UnsafeFetchError);
  assert.equal(assertSafeUrl('https://covers.openlibrary.org/x', [443], undefined, ['openlibrary.org']).hostname, 'covers.openlibrary.org');
});

test('lookup rejects names that resolve to internal addresses (DNS rebinding)', async () => {
  const fakeResolve = ((_h: string, _o: unknown, cb: (e: null, a: { address: string; family: number }[]) => void) =>
    cb(null, [{ address: '10.0.0.5', family: 4 }])) as never;
  const lookup = guardedLookup({ resolve: fakeResolve });
  const err = await new Promise<Error | null>((resolve) => lookup('books.example', { all: true }, (e) => resolve(e)));
  assert.ok(err instanceof BlockedAddressError);
});

// Local test server. 127.0.0.1 is allowed ONLY in these tests.
let server: Server;
let base: string;
let port: number;
const onlyMetadataBlocked = (a: string) => a.startsWith('169.254.');

before(async () => {
  server = createServer((req, res) => {
    if (req.url === '/book') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<html><head><title>The Hobbit</title><script>evil()</script></head><body><p>A classic.</p></body></html>');
    } else if (req.url === '/big') {
      res.writeHead(200, { 'content-type': 'text/plain' });
      res.end('x'.repeat(5_000));
    } else if (req.url === '/pdf') {
      res.writeHead(200, { 'content-type': 'application/pdf' });
      res.end('%PDF');
    } else if (req.url === '/to-metadata') {
      res.writeHead(302, { location: `http://169.254.169.254:${port}/latest/meta-data/` });
      res.end();
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${port}`;
});
after(() => server.close());

const opts = () => ({
  allowedPorts: [port],
  isBlocked: onlyMetadataBlocked,
  dispatcher: createGuardedDispatcher({ isBlocked: onlyMetadataBlocked }),
});

test('fetches allowed HTML', async () => {
  const r = await safeFetch(`${base}/book`, opts());
  assert.equal(r.status, 200);
  assert.match(r.body, /The Hobbit/);
});

test('cuts off large responses', async () => {
  const r = await safeFetch(`${base}/big`, { ...opts(), maxBytes: 1_000 });
  assert.equal(r.body.length, 1_000);
  assert.equal(r.truncated, true);
});

test('rejects unwanted content types', async () => {
  await assert.rejects(safeFetch(`${base}/pdf`, opts()), /content type application\/pdf/);
});

test('checks every redirect hop', async () => {
  await assert.rejects(safeFetch(`${base}/to-metadata`, opts()), /target address not allowed/);
});

test('real dispatcher blocks the local server', async () => {
  await assert.rejects(
    safeFetch(`http://localhost:${port}/book`, { allowedPorts: [port] }),
    (e: Error & { cause?: Error }) => e.cause instanceof BlockedAddressError,
  );
});

test('tool wraps content as untrusted data and strips scripts', async () => {
  const r = await runFetchUrlTool('t1', { url: `${base}/book` }, opts());
  assert.equal(r.status, 'success');
  const text = r.content?.[0]?.text ?? '';
  assert.match(text, /^<untrusted_web_content source=/);
  assert.doesNotMatch(text, /evil/);
});

test('tool returns a neutral error for blocked targets', async () => {
  const r = await runFetchUrlTool('t2', { url: 'http://169.254.169.254/' });
  assert.equal(r.status, 'error');
  assert.equal(r.content?.[0]?.text, 'Blocked: target address not allowed.');
});
