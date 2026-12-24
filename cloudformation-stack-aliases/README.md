# Rename CloudFormation stacks with stack aliases

Example code for the article:

- English: [Rename a CloudFormation Stack with Stack Aliases](https://sascha-ms.de/en/rename-cloudformation-stack)
- German: [CloudFormation Stack umbenennen: Stack-Alias in der Praxis](https://sascha-ms.de/2026/6676-cloudformation-stack-umbenennen)

A fictional bike rental adopts a new naming convention (`<environment>-<region>-<workload>`).
A small script reads an "old stack name → alias" mapping, checks it against the existing stacks
and only calls `SetAlias` when you pass `--apply`.

## Files

| Path | Content |
| --- | --- |
| `aliases.json` | Mapping of existing stack names to the desired aliases |
| `src/plan.ts` | Pure planning logic: set, skip or error per entry (name rules, conflicts) |
| `src/aws.ts` | Lists active stacks with their alias and calls `SetAlias` |
| `src/cli.ts` | Command line: dry run by default, `--apply` sets the aliases |
| `test/plan.test.ts` | Tests for the planning logic |
| `test/aws.test.ts` | Tests with `aws-sdk-client-mock` (pagination, SetAlias calls) |
| `iam-policy.json` | Example policy: alias management scoped to stack ARNs |

## Run

```bash
npm install
npm run typecheck
npm test

# Dry run against your account (needs AWS credentials and a Region)
npx tsx src/cli.ts aliases.json

# Set the aliases
npx tsx src/cli.ts aliases.json --apply
```

The script only adds aliases. It never removes or changes existing ones – do that deliberately with
`aws cloudformation remove-alias --alias-name <alias>`.

## Checked with

- Node.js 22, TypeScript 7.1.2, Vitest 5.1.2
- @aws-sdk/client-cloudformation 3.1197.0 (type check and tests with a mocked client; not run against a real account)
