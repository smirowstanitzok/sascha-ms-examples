// scripts/reproduce.ts
import { mkdirSync } from 'node:fs';
import { writeHeapSnapshot } from 'node:v8';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

type Handler = (event: APIGatewayProxyEventV2) => Promise<APIGatewayProxyResultV2>;

const variant = process.argv[2] === 'fixed' ? 'fixed' : 'leaky';
const { handler }: { handler: Handler } =
  variant === 'fixed' ? await import('../src/handler.js') : await import('../src/handler-leaky.js');

const gc = (globalThis as { gc?: () => void }).gc;
if (!gc) {
  console.warn('Tip: start with --expose-gc for stable measurements');
}

// Heap in MB after a full garbage collection
function heapMb(): number {
  gc?.();
  return Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 10) / 10;
}

// Every call simulates a new visitor with their own session
function fakeEvent(i: number): APIGatewayProxyEventV2 {
  return {
    pathParameters: { showId: `show-${i % 20}` },
    queryStringParameters: { category: i % 2 === 0 ? 'parkett' : 'rang' },
    headers: { 'x-session-id': `session-${i}` },
  } as unknown as APIGatewayProxyEventV2;
}

const WARMUP = 1_000;
const TOTAL = 10_000;
const writeSnapshots = process.env.SNAPSHOTS === '1';
if (writeSnapshots) mkdirSync('snapshots', { recursive: true });

for (let i = 0; i < WARMUP; i++) await handler(fakeEvent(i));
const start = heapMb();
console.log(`${variant}: after ${WARMUP} calls heap = ${start} MB`);
if (writeSnapshots) console.log('Snapshot 1:', writeHeapSnapshot(`snapshots/${variant}-1.heapsnapshot`));

for (let i = WARMUP; i < TOTAL; i++) {
  await handler(fakeEvent(i));
  if ((i + 1) % 3_000 === 0) console.log(`${variant}: after ${i + 1} calls heap = ${heapMb()} MB`);
}

const end = heapMb();
if (writeSnapshots) console.log('Snapshot 2:', writeHeapSnapshot(`snapshots/${variant}-2.heapsnapshot`));
console.log(`${variant}: growth ${Math.round((end - start) * 10) / 10} MB over ${TOTAL - WARMUP} calls`);
