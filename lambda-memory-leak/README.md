# Find a Lambda memory leak with Node.js heap snapshots

Example code for the article:

- English: [Lambda memory leak: find it with Node.js heap snapshots](https://sascha-ms.de/en/lambda-memory-leak-heap-snapshots)
- German: [Speicherleck in Lambda finden: Heap-Snapshots mit Node.js](https://sascha-ms.de/2026/5883-speicherleck-lambda)

A fictional ticket shop calculates seat prices in a Lambda function. `handler-leaky.ts` caches quotes in a module-level `Map` whose key contains the session ID, so memory grows with every visitor. `handler.ts` fixes it with a bounded cache.

## Files

| File | Purpose |
| --- | --- |
| `src/prices.ts` | Price calculation (50 seats per quote) |
| `src/handler-leaky.ts` | Handler with the memory leak |
| `src/cache.ts` | Small LRU cache with upper limit and expiry time |
| `src/handler.ts` | Fixed handler |
| `src/heap-snapshot.ts` | Writes a heap snapshot every n invocations and uploads it to S3 |
| `scripts/reproduce.ts` | Calls the handler 10,000 times locally and measures the heap |
| `test/memory.test.ts` | Cache tests and a memory test with the Node.js test runner |
| `lib/ticketshop-stack.ts`, `bin/app.ts`, `cdk.json` | AWS CDK stack (HTTP API, Lambda, private snapshot bucket) |

## Run locally

```bash
npm install
npm run typecheck
SNAPSHOTS=1 npm run repro:leaky   # writes snapshots/leaky-1.heapsnapshot and leaky-2.heapsnapshot
npm run repro:fixed
npm test
```

Load both snapshots in Chrome DevTools (Memory tab → Load), select the second one and switch to “Comparison”.

## Deploy (test environment only)

```bash
npx cdk bootstrap
npx cdk deploy -c variant=leaky -c heapSnapshotEvery=500
```

Heap snapshots contain everything in memory, including tokens and customer data. The bucket is private, encrypted and deletes objects after three days. Set `heapSnapshotEvery` back to `0` afterwards.

## Tested with

Node.js 22.23, TypeScript 7.0.2, tsx 4.23, aws-cdk-lib 2.279.0, @aws-sdk/client-s3 3.1191.0 (`tsc --noEmit`, `npm test` and `cdk synth` pass).
