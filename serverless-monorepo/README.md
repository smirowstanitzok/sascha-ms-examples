# Serverless monorepo with npm workspaces and TypeScript

Example code for the article [Serverless monorepo with npm workspaces and TypeScript](https://sascha-ms.de/en/serverless-monorepo-npm-workspaces) (German version: [Serverless Monorepo mit npm Workspaces und TypeScript](https://sascha-ms.de/2026/5092-serverless-monorepo)).

A fictional bike rental with two Serverless Framework services and one internal TypeScript package, wired together with npm workspaces and Serverless Compose.

## Files

| Path | Purpose |
| --- | --- |
| `package.json` | Root package with `workspaces` and shared scripts |
| `tsconfig.base.json` | TypeScript settings shared by all packages |
| `serverless-compose.yml` | Connects both services and passes outputs as parameters |
| `packages/shared/` | Internal package `@radverleih/shared`: types, validation, HTTP helpers, tests |
| `services/bikes/` | `GET /bikes/{bikeId}` with its own DynamoDB table, exports table name and ARN |
| `services/rentals/` | `POST /rentals`, reads the bikes table, writes to its own table |

## Run it

```bash
npm install
npm run typecheck
npm test

# needs AWS credentials and Serverless Framework v4 (serverless login)
serverless deploy
serverless rentals deploy   # deploy a single service
serverless remove           # clean up (deletes the tables and their data)
```

## Tested with

Node.js 22.23, npm 10.9, TypeScript 5.9.3, @aws-sdk/lib-dynamodb 3.1185, esbuild 0.25 (bundling check). Lambda runtime in `serverless.yml`: `nodejs24.x`. Type check and tests were run locally; the deployment itself was not executed for this example.
