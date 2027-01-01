# Reminders with EventBridge Scheduler and Lambda

Example code for the article [Reminders with EventBridge Scheduler and Lambda](https://sascha-ms.de/en/reminders-eventbridge-scheduler) (German version: [Erinnerungen mit EventBridge Scheduler und Lambda planen](https://sascha-ms.de/2027/7481-erinnerungen-mit-eventbridge-scheduler)).

A fictional sports club books course spots through an HTTP API. For every booking, the API creates a one-time EventBridge Scheduler schedule (`at()` in UTC, `ActionAfterCompletion: DELETE`) that invokes a Lambda function two hours before the course starts. Rescheduling replaces the schedule, cancelling deletes it, and the receiving function checks the current state in DynamoDB before sending anything.

## Files

| File | Purpose |
| --- | --- |
| `src/reminder.ts` | Pure logic: reminder time, `at()` expression, schedule name, send decision |
| `src/scheduler.ts` | CreateSchedule / UpdateSchedule / DeleteSchedule with one input builder |
| `src/bookings.ts` | HTTP API handlers: create, reschedule, cancel |
| `src/send-reminder.ts` | Target of the schedule: checks DynamoDB, marks and sends once |
| `test/reminder.test.ts` | Vitest tests for edge cases (late bookings, stale and duplicate invocations, conflicts) |
| `serverless.yml` | Serverless Framework v4: functions, table, schedule group, DLQ, scheduler role |

## Run

```bash
npm install
npm run typecheck
npm test
serverless deploy --stage dev
```

## Tested with

Node.js 22, TypeScript 7.1.2, Vitest 5.1.2 (11 tests), AWS SDK for JavaScript v3 3.1200.0. The CloudFormation template was packaged with osls 4.11.0 and checked with cfn-lint; the stack was not deployed to an AWS account as part of the article.
