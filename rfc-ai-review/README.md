# Review an RFC with AI

Example code for the article **“Review an RFC with AI: Prompt Template and Script”**
([English](https://sascha-ms.de/en/review-rfc-with-ai) · [German](https://sascha-ms.de/2026/6716-rfc-mit-ki-gegenlesen)).

A small TypeScript CLI that sends an RFC draft to Claude on Amazon Bedrock (Converse API with structured outputs),
gets back up to seven findings phrased as questions, checks every quote against the RFC and prints a Markdown checklist.
The sample RFC comes from a fictional bike rental.

## Files

| Path | Purpose |
| --- | --- |
| `src/findings.ts` | Zod schema and hand-written JSON Schema for the findings |
| `src/prompt.ts` | System prompt and user prompt (RFC first, task and rules after) |
| `src/quotes.ts` | Checks whether each quote really appears in the RFC |
| `src/format.ts` | Turns the findings into a sorted Markdown checklist |
| `src/review-rfc.ts` | Bedrock Converse call and CLI entry point |
| `test/review.test.ts` | Vitest tests, offline with a fake client |
| `docs/rfcs/0007-rental-status-via-events.md` | Deliberately incomplete sample RFC |

## Run it

```bash
npm install
npm run typecheck
npm test
```

Real run (needs AWS credentials with `bedrock:InvokeModel` for the model):

```bash
export AWS_REGION=eu-central-1
export MODEL_ID=global.anthropic.claude-haiku-5-5
npm run review -- docs/rfcs/0007-rental-status-via-events.md
```

Only send RFCs to models your company has approved for internal content.

## Tested with

Node.js 22, TypeScript 7.1, Vitest 5.1, @aws-sdk/client-bedrock-runtime 3.1197, Zod 4.6.
