# AWS Amplify Gen 3: bookings with Postgres and row-level security

Example code for the article **AWS Amplify Gen 3: build a web app with Postgres and auth**:

- English: https://sascha-ms.de/en/aws-amplify-gen-3-postgres-auth
- German: https://sascha-ms.de/2026/4579-aws-amplify-gen-3

A fictional bike rental: signed-in users book bikes and only see their own bookings. Anyone can check which bikes are taken on a given day without seeing who booked them.

## Files

| File | Purpose |
| --- | --- |
| `migrations/20261201090000_create_bookings.sql` | Table, row-level security policies, grants and the `booked_bikes` function |
| `src/bookings.ts` | Small TypeScript wrapper around `@aws-amplifygen3/backend-client-js` |
| `test/bookings.test.ts` | Vitest tests for the input validation (no backend needed) |
| `scripts/rls-check.sh` | Tests the policies with two users against a deployed `preview` environment (needs `curl` and `jq`) |

## Run the tests

```bash
npm install
npm run typecheck
npm test
```

## Use it in your Amplify app

```bash
aws amplifygen3 create --name bike-rental
aws amplifygen3 local backend add
aws amplifygen3 local migration create --description "create bookings"
# copy the SQL from migrations/ into the new file, then:
aws amplifygen3 local run
aws amplifygen3 deploy
aws amplifygen3 backend info --env preview
API=<AMPLIFY_BACKEND_URL> KEY=<AMPLIFY_BACKEND_PUBLISHABLE_KEY> bash scripts/rls-check.sh
```

Delete the test users afterwards with `aws amplifygen3 backend user delete --env preview --email <email> --yes`, and the app with `aws amplifygen3 app delete --app bike-rental --yes` when you are done.

## Tested with

- Node.js 22.23
- TypeScript 7.0.2, Vitest 5.1.2
- @aws-amplifygen3/backend-client-js 1.0.0
- Migration checked against PostgreSQL 16 with a local stand-in for `auth.uid()` (December 2026)
