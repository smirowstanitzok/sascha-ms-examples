# GraphQL fragment reuse limit (GraphQL.js 16.16 / 17.2)

Example code for the article
[“GraphQL fragment reuse limit in GraphQL.js explained”](https://sascha-ms.de/en/graphql-fragment-reuse-limit)
(German version: [“GraphQL Fragment Reuse: das neue Limit in GraphQL.js”](https://sascha-ms.de/2026/7047-graphql-fragment-reuse)).

A fictional library API shows how the new `MaxFragmentReuseRule` works, how to measure the fragment work of your own
operations and how to set your own limit in Apollo Server on AWS Lambda.

## Files

| File | Purpose |
| --- | --- |
| `src/schema.ts` | Library schema with a cyclic `recommendation` field and a `similar` list |
| `src/fragment-work.ts` | Measures the units an operation consumes (binary search over `maxFragmentReuseWork`) |
| `src/server.ts` | Apollo Server 5 with `validationOptions.maxFragmentReuseWork` and a logging plugin |
| `src/handler.ts` | Lambda handler (`@as-integrations/aws-lambda`, HTTP API payload v2) |
| `lib/library-api-stack.ts`, `bin/app.ts` | AWS CDK stack: Lambda (Node.js 22, arm64) behind an HTTP API |
| `scripts/check-operations.ts` | CI check: measures every operation in `operations/*.graphql` |
| `scripts/bench-attack.ts` | Runs the doubling fragment chain and prints duration and response size |
| `test/` | Vitest tests for the rule, the measurement and the server |

## Run it

```bash
npm install
npm test
npm run check:operations
MAX_FRAGMENT_REUSE_WORK=1000 npm run check:operations
npx tsx scripts/bench-attack.ts 13 Infinity   # behaviour before the update
npx tsx scripts/bench-attack.ts 14            # rejected by the default limit
npx cdk synth
```

`npx cdk deploy` needs AWS credentials. Remove the stack with `npx cdk destroy`.

## Tested versions

graphql 16.16.0, @apollo/server 5.5.5, @as-integrations/aws-lambda 4.1.0, aws-cdk-lib 2.280.0, aws-cdk 2.1152.0,
TypeScript 7.1.2, Vitest 5.1.2, Node.js 22.
