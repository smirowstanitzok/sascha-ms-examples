# Measure LLM confidence: when AI should say "unsure"

Example code for the article [Measure LLM confidence: when AI should say “unsure”](https://sascha-ms.de/en/measure-llm-confidence) (German version: [LLM-Konfidenz messen: wann die KI „unklar“ sagen soll](https://sascha-ms.de/2026/5956-llm-konfidenz-messen)).

A support email classifier for the fictional bike rental "Radwerk" asks the model several times, uses the agreement of the answers as confidence, derives a threshold from a gold set (with a Wilson lower bound) and hands unclear cases over to humans via Lambda and SQS.

## Files

| File | Purpose |
| --- | --- |
| `src/labels.ts` | Categories, answer parser, system prompt |
| `src/sampler.ts` | Draws k answers via the Amazon Bedrock Converse API |
| `src/confidence.ts` | Majority vote and auto/unsure decision |
| `src/selective.ts` | Coverage curve, Wilson lower bound, threshold, reliability bins, ECE |
| `src/record.ts` | Records k samples per gold-set email as JSONL (needs AWS) |
| `src/report.ts` | Offline evaluation of the recorded samples |
| `src/handler.ts` | Lambda handler: SQS in, routed queue or review queue out |
| `test/selective.test.ts` | Vitest tests |
| `data/samples.example.jsonl` | 60 made-up recordings (illustrative, not a real model run) |
| `data/gold.example.jsonl` | A few example gold-set emails |
| `serverless.yml` | Serverless Framework v4: queues, DLQ, Lambda, IAM |

## Run

```bash
npm install
npm test
npm run report:example
TARGET_ACCURACY=0.8 npm run report:example

# with your own gold set and AWS credentials
SAMPLES=5 npm run record -- data/gold.jsonl data/samples.jsonl
npm run report

# deploy
serverless deploy
```

Set `MODEL_ID` to the model or inference profile ID from your Bedrock console.

Tested with Node.js 22, TypeScript 7, Vitest 5, AWS SDK for JavaScript v3.
