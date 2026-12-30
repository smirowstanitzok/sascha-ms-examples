# GraphQL query complexity: stop costly queries in Apollo

Code for the article **[GraphQL Query Complexity: Stop Costly Queries in Apollo](https://sascha-ms.de/en/graphql-query-complexity-apollo)** (German original: [GraphQL Query Complexity: teure Abfragen in Apollo stoppen](https://sascha-ms.de/2026/7198-graphql-query-complexity)).

A small GraphQL API for a fictional city library on AWS Lambda with four protection layers:

1. **Token limit** while parsing (`parseOptions.maxTokens`)
2. **Fragment expansion limit** (`maxRecursiveSelections` in Apollo Server)
3. **Depth limit** as a custom validation rule
4. **Cost limit** as an Apollo plugin that estimates the cost with the real request variables (`graphql-query-complexity`)

Plus a hard upper bound for `first` in the resolvers.

## Files

| File | Purpose |
| --- | --- |
| `src/schema.ts` | Schema, in-memory sample data, `pageSize()` upper bound |
| `src/limits/depthLimit.ts` | Validation rule for the maximum depth (fragment-aware, cached) |
| `src/limits/costPlugin.ts` | Apollo plugin with list estimator, `report`/`enforce` mode and JSON cost log |
| `src/server.ts` | Apollo Server with all layers, configuration from environment variables |
| `src/handler.ts` | Lambda handler for an HTTP API (payload v2) |
| `serverless.yml` | Deployment with Serverless Framework v4 (`nodejs24.x`, arm64) |
| `test/limits.test.ts` | Vitest tests for every layer and the "no variables" pitfall |
| `vitest.config.mts` | Alias so all modules share one copy of `graphql` |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy (needs AWS credentials and Serverless Framework v4):

```bash
npx serverless deploy
```

The API starts with `COST_MODE: report`: it only logs the cost (`{"msg":"graphql_cost",...}`). Derive your limit from real values, then switch to `enforce`.

## Tested with

Node.js 22, Apollo Server 5.5.5, graphql 16.16.0, graphql-query-complexity 2.0.0, @as-integrations/aws-lambda 4.1.0, TypeScript 5.9.3, Vitest 5.1.2 (December 2026). Apollo Server 6 requires graphql 17 and is not yet supported by the Lambda integration.
