# neverthrow order flow: chaining Results in TypeScript

Example code for the article **[neverthrow TypeScript guide: chaining Results cleanly](https://sascha-ms.de/en/neverthrow-typescript)** ([German version](https://sascha-ms.de/2026/4327-neverthrow-typescript)).

A fictional bookshop accepts orders through an HTTP API. The order process has five steps (validate input, load book, check stock, apply coupon, save order), each of which can fail in its own way. The steps are chained with `andThen` from [neverthrow](https://github.com/supermacro/neverthrow), and TypeScript infers the error union automatically. The Lambda function is deployed with AWS CDK.

## Files

| File | Purpose |
| --- | --- |
| `src/errors.ts` | Error kinds as a discriminated union, `assertNever` |
| `src/types.ts` | Domain types and the `BookRepository` interface |
| `src/validate.ts` | Synchronous step: validates the request body (`Result`) |
| `src/pricing.ts` | Synchronous steps: stock check and coupon (`Result`) |
| `src/catalog.ts` | Asynchronous steps with `ResultAsync.fromPromise` |
| `src/order-flow.ts` | The chain with `okAsync` and `andThen` |
| `src/http.ts` | Maps the result to an HTTP response with `match` |
| `src/repository.ts` | DynamoDB implementation of the repository |
| `src/handler.ts` | Lambda handler |
| `examples/safe-try.ts` | The same flow written linearly with `safeTry` |
| `examples/own-pipe.ts` | A minimal `andThen` helper without a library |
| `test/*.test.ts` | Tests with the Node.js test runner (no AWS needed) |
| `bin/app.ts`, `lib/bookshop-order-stack.ts` | AWS CDK app: Lambda, HTTP API, DynamoDB |

## Run it

```bash
npm install
npm run typecheck
npm test
```

Node.js 22.18 or newer runs the `.ts` files directly (type stripping), so tests and the CDK app need no build step.

## Deploy (optional)

```bash
npx cdk bootstrap   # only once per account and region
npx cdk deploy
```

The stack creates real AWS resources (Lambda, HTTP API, DynamoDB on demand). The endpoint has no authentication, so remove it after trying it out:

```bash
npx cdk destroy
```

## Checked versions

neverthrow 8.2.0, TypeScript 7.0.2, Node.js 22.23, aws-cdk-lib 2.278.0 (type check, 6 passing tests, `cdk synth`).
