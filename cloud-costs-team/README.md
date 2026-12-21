# Cloud costs in the team: showback before chargeback

Example code for the article:

- English: [Cloud Costs in the Team: Showback Before Chargeback](https://sascha-ms.de/en/cloud-costs-team-showback)
- German: [Cloud-Kosten im Team verankern: Showback statt Chargeback](https://sascha-ms.de/2026/6332-cloud-kosten-im-team)

A fictional bike rental company ("Wheelworks") wants its team `bike-rental` to see its own AWS costs every week. The Serverless Framework service tags all resources via `stackTags`, creates a monthly AWS Budget filtered by the `team` tag and runs a Lambda function every Monday that queries Cost Explorer for the last 14 days (grouped by the `service` tag), compares both weeks and sends the result to an SNS topic.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Service with `stackTags` (team, service, environment), weekly schedule, SNS topic with email subscription, `AWS::Budgets::Budget` with forecast and actual alerts |
| `src/cost-report.ts` | Lambda handler: one `GetCostAndUsage` call (us-east-1), splits the days into two weeks, publishes the report via SNS |
| `src/report.ts` | Pure functions: parse tag keys, compare weeks, flag notable changes, format the report |
| `test/report.test.ts` | Unit tests with Vitest (no AWS needed) |

## Run it

```bash
npm install
npm test
npx tsc --noEmit
serverless deploy --param="reportEmail=team-bike-rental@example.com" --param="monthlyBudget=200"
serverless invoke --function costCheck
```

Before the first report shows numbers, activate the tag keys `team` and `service` under **Billing and Cost Management → Cost allocation tags**. New keys can take up to 24 hours to appear there and up to another 24 hours to show up in Cost Explorer.

Costs: each Cost Explorer API request costs 0.01 USD (one per week here). Budgets with notifications are free.

## Tested with

- Node.js 22, TypeScript 5.9, Vitest 3.2
- `@aws-sdk/client-cost-explorer` and `@aws-sdk/client-sns` 3.1194
- Serverless Framework v4 (config only; not deployed against a real account)
