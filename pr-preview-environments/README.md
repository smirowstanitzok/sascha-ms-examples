# Environment per pull request with GitHub Actions

Example code for the article:

- English: [Environment per pull request with GitHub Actions](https://sascha-ms.de/en/environment-per-pull-request)
- German: [Umgebung pro Pull Request mit Serverless und GitHub Actions](https://sascha-ms.de/2026/6042-umgebung-pro-pull-request)

A fictional sports club runs a small course booking API (HTTP API, two Lambda functions, one DynamoDB table). Every pull request gets its own Serverless Framework stage `pr-<number>` with its own stack. GitHub Actions deploys it via OIDC, runs integration tests against the real API and removes the stack when the PR is closed. A nightly workflow removes preview stacks whose PR is closed or that are older than 72 hours.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | Service with stage parameters (`stages.<stage>.params`), stack tags `preview` and `pr-number`, DynamoDB table with `DeletionPolicy` per stage |
| `src/handler.ts` | Lambda handlers `listKurse` and `createKurs`, input validation in `parseKurs` |
| `scripts/stage-name.ts` | Builds the stage name from the PR number and checks the AWS name limits (64/64/128 characters) |
| `scripts/find-stale-previews.ts` | Finds preview stacks by tag and compares them with open pull requests |
| `test/unit.test.ts` | Unit tests with `node:test` (no AWS needed) |
| `test/integration.test.ts` | Integration tests against a deployed preview (`API_URL`) |
| `github-workflows/preview.yml` | Deploy, test and remove per pull request |
| `github-workflows/preview-cleanup.yml` | Nightly cleanup as a safety net |
| `github-workflows/trust-policy.json` | IAM trust policy for the GitHub environment `preview` |

The workflow files are stored in `github-workflows/` so they do not run in this examples repository. Copy them to `.github/workflows/` in your own project.

## Run it

```bash
npm install
npm run typecheck
npm test
npx tsx scripts/stage-name.ts 123
API_URL=https://abc123.execute-api.eu-central-1.amazonaws.com npm run test:integration
```

For the pipeline you need:

- an IAM OIDC provider for `token.actions.githubusercontent.com` and a role with the trust policy from `github-workflows/trust-policy.json` (replace account, organization and repository)
- a GitHub environment `preview` and the repository variable `PREVIEW_DEPLOY_ROLE_ARN`
- the secret `SERVERLESS_ACCESS_KEY` for Serverless Framework v4
- a `package-lock.json` (run `npm install` once and commit it, `npm ci` needs it)

## Tested with

- Node.js 22 locally (runtime `nodejs24.x` in Lambda)
- TypeScript 7.1.2, tsx 4.21, `@aws-sdk/*` 3.1194
- Type check and unit tests pass; the Serverless Framework deploy and the workflows were not run against AWS when the article was written.
