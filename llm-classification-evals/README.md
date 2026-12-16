# Evaluate LLM classification in TypeScript

Example code for the article **Evaluate LLM classification in TypeScript**:

- English: https://sascha-ms.de/en/evaluate-llm-classification-typescript
- German: https://sascha-ms.de/2026/5898-llm-klassifizierung-evaluieren

A small eval for an LLM classifier: a labeled gold set (JSONL), precision, recall, F1 and macro F1 per class, a confusion matrix, a threshold gate that fails CI, and a nightly Lambda (Serverless Framework v4) that publishes the metrics to CloudWatch with an alarm. The example domain is a fictional bike rental called "Radwerk".

## Files

| File | Purpose |
| --- | --- |
| `src/labels.ts` | Categories and the `invalid` marker |
| `src/metrics.ts` | Confusion matrix, precision, recall, F1, macro F1 |
| `src/classifier.ts` | Bedrock Converse classifier and keyword baseline |
| `src/runEval.ts` | Gold set loader and runner with limited concurrency |
| `src/gate.ts` | Threshold check and text report |
| `src/cli.ts` | Command-line entry point (exit code 1 on failure) |
| `src/nightly.ts` | Lambda handler that writes CloudWatch metrics |
| `data/goldset.jsonl` | 24 labeled example emails |
| `eval-thresholds.json` | Quality thresholds |
| `serverless.yml` | Nightly schedule, IAM and CloudWatch alarm |
| `test/metrics.test.ts` | Vitest unit tests |

## Run

```bash
npm install
npm test               # 6 unit tests
npm run eval:offline   # keyword baseline, no AWS needed (fails the gate on purpose)
export AWS_REGION=eu-central-1
export MODEL_ID=eu.anthropic.claude-haiku-5-5
npm run eval           # 3 runs against Amazon Bedrock
```

Nightly run:

```bash
serverless deploy
serverless invoke -f nightlyEval
```

## Tested with

Node.js 22, TypeScript 5.9, Vitest 3, AWS SDK for JavaScript v3. Checked with `tsc --noEmit`, `vitest run` and the offline eval. The Bedrock and Lambda parts were not executed against a live AWS account. Check which inference profiles are enabled in your Region before running.
