# Embedded metric format: business metrics from Lambda

Example code for the article [Embedded metric format: business metrics from Lambda](https://sascha-ms.de/en/embedded-metric-format-lambda) (German original: [Embedded Metric Format: Geschäftsmetriken aus Lambda](https://sascha-ms.de/2026/5331-embedded-metric-format-lambda)).

A bike rental Lambda function behind an HTTP API books bike returns and writes business metrics (completed rentals, rental duration, revenue) as CloudWatch embedded metric format (EMF) log lines using Powertools for AWS Lambda. A CloudWatch alarm fires when no returns arrive for an hour.

## Files

| File | Purpose |
| --- | --- |
| `src/emf-raw.ts` | A hand-written EMF line without any library |
| `src/metrics.ts` | Two Powertools Metrics instances: totals and per station |
| `src/return-bike.ts` | Lambda handler with Middy and logMetrics |
| `test/return-bike.test.ts` | Vitest tests that check the EMF output and dimension sets |
| `vitest.config.ts` | Enables Powertools dev mode without disabling metrics |
| `serverless.yml` | Serverless Framework v4: function, HTTP API, SNS topic and alarm |

## Run locally

```bash
npm install
npx tsc --noEmit
npx vitest run
node src/emf-raw.ts   # Node.js 22.18+ (type stripping)
```

## Deploy (optional, creates AWS resources)

```bash
npx serverless deploy
npx serverless remove   # clean up
```

## Tested versions

Node.js 22, TypeScript 7.0, @aws-lambda-powertools/metrics 2.37, @middy/core 7.9, Vitest 5.1 (December 2026). Not deployed to AWS as part of the check.
