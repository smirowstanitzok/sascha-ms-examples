// scripts/read-units.ts
// Estimate DynamoDB read request units per load: full replay vs. snapshot
// Strongly consistent Query: item sizes are summed and rounded up to 4 KB per RRU.
// Eventually consistent GetItem: half an RRU per started 4 KB.
const EVENT_BYTES = 300;
const SNAPSHOT_BYTES = 1_000;
const SNAPSHOT_EVERY = 100;

const queryRru = (events: number) => Math.max(1, Math.ceil((events * EVENT_BYTES) / 4096));
const getRru = (bytes: number) => Math.ceil(bytes / 4096) * 0.5;

console.log('events | full replay | with snapshot (worst case)');
for (const events of [50, 100, 1_000, 10_000, 50_000]) {
  const after = Math.min(events, SNAPSHOT_EVERY - 1); // worst case: just before the next snapshot
  const withSnapshot = getRru(SNAPSHOT_BYTES) + queryRru(after);
  console.log(`${events} | ${queryRru(events)} RRU | ${withSnapshot} RRU`);
}
