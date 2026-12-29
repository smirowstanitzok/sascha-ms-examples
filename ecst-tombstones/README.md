# Tombstone events: distribute deletions safely

Example code for the article **[Tombstone Events: Distribute Deletions Safely](https://sascha-ms.de/en/tombstone-events-dynamodb-lambda)** (German version: [Tombstone-Events: gelöschte Daten sicher verteilen](https://sascha-ms.de/2026/7057-tombstone-events)).

A fictional ticket shop, continuing [event-carried state transfer](../eventbridge-event-carried-state-transfer): the catalog publishes changes as `ConcertUpdated` and hard deletions as `ConcertDeleted` (ID and version only). The booking service does not delete its local copy but stores a tombstone with the version and a TTL, so late updates from retries or a DLQ redrive cannot bring a deleted concert back.

## Files

| File | Purpose |
| --- | --- |
| `src/concert-events.ts` | Event contracts and validation |
| `src/to-event.ts` | Maps DynamoDB stream records (INSERT/MODIFY/REMOVE) to EventBridge entries, skips TTL deletions |
| `src/publisher.ts` | Stream Lambda that publishes in stream order |
| `src/copy-store.ts` | Conditional writes for updates and tombstones, reader that hides tombstones |
| `src/update-copy.ts` | Lambda behind the EventBridge rule for both event types |
| `test/fake-table.ts` | In-memory table that evaluates the version condition |
| `test/*.test.ts` | 11 tests with the Node.js test runner, including the "zombie" without a tombstone |
| `serverless.yml` | Serverless Framework v4: tables, stream, bus, rule with retry policy, DLQs |

## Run

```bash
npm install
npm run typecheck
npm test
# with Serverless Framework v4 and AWS credentials:
serverless deploy --stage dev
```

Expected: `# pass 11` and `# fail 0`.

## Tested with

Node.js 22, TypeScript 7.1.2, tsx 4.23.16, AWS SDK for JavaScript v3.1198 (type check and 11 passing tests). `serverless.yml` targets Serverless Framework v4 and was validated as YAML, not deployed.

Deploying creates billable resources (DynamoDB, Lambda, EventBridge, SQS). Remove them with `serverless remove --stage dev`.
