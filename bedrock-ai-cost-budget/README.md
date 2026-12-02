# Cap Amazon Bedrock costs with AWS AI budgets

Example code for the article **Cap Amazon Bedrock Costs with AWS AI Budgets**:

- English: https://sascha-ms.de/en/cap-amazon-bedrock-costs-ai-budgets
- German: https://sascha-ms.de/2026/4692-bedrock-kosten-begrenzen

A fictional bookstore offers AI book recommendations. An AI cost budget for the Lambda execution role sends alerts to an SNS topic. A watcher Lambda moves an AI mode in SSM Parameter Store from `normal` to `economy` (small model) and then to `off` (static texts). A scheduled function resets the mode after each daily budget period.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Serverless Framework v4 service: HTTP API, SNS topic with policy for AWS Budgets, SSM parameter, schedule |
| `src/mode.ts` | Pure logic: mode steps, idempotent alert handling, model choice |
| `src/state-store.ts` | Read and write the state in SSM Parameter Store |
| `src/budget-watcher.ts` | SNS handler for budget alerts |
| `src/recommend.ts` | HTTP handler that calls Amazon Bedrock (Converse) depending on the mode |
| `src/reset.ts` | Scheduled reset to `normal` |
| `test/mode.test.ts` | Unit tests with the Node.js test runner |

## Run

```bash
npm install
npx tsc --noEmit
npm test
serverless deploy --stage prod
```

After the deploy, create an AI cost budget for the execution role of the `recommend` function (identity type "IAM principals", daily period, alert at 80 %) and enter the `AiBudgetAlertsArn` stack output as the Amazon SNS topic. Adjust `MODEL_LARGE` and `MODEL_SMALL` to models enabled in your Region.

Tested with Node.js 22, TypeScript 7.0.2, @aws-sdk/client-bedrock-runtime and @aws-sdk/client-ssm 3.1183.0, tsx 4.23.15 (type check and unit tests; no deploy in CI).
