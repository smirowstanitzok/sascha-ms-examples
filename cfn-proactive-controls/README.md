# CloudFormation proactive controls: stop data loss on deploy

Example code for the article
[CloudFormation proactive controls: stop data loss on deploy](https://sascha-ms.de/en/cloudformation-proactive-controls)
(German version: [CloudFormation Proactive Controls gegen Datenverlust](https://sascha-ms.de/2026/4593-cloudformation-proactive-controls)).

## Files

| Path | Purpose |
| --- | --- |
| `src/list-controls.ts` | Lists all AWS-managed `AWS::Controls::*` hooks and their mode |
| `src/check-change-set.ts` | Waits for a change set, reads findings via `DescribeEvents`, exits 1 on findings (`--strict` also on WARN) |
| `src/findings.ts` | Pure logic to extract and evaluate findings |
| `test/findings.test.ts` | Vitest tests for the logic (no AWS access needed) |
| `controls/serverless.yml` | Serverless Framework service that configures two controls (FAIL in `prod`, WARN elsewhere) |
| `cdk/controls-stack.ts` | Same configuration with AWS CDK (`CfnHookTypeConfig`, stack filter `bike-rental-prod*`) |
| `app/serverless.yml`, `app/src/start-rental.ts` | Small bike rental app for the experiment (deploymentMethod `changesets`) |

## Run

```bash
npm install
npm test            # 6 tests
npm run typecheck
npm run synth       # CDK stack with two HookTypeConfig resources

# needs AWS credentials
npm run controls
npm run check -- <stack-name> <change-set-name> --strict
```

Only run the experiment in `app/` in a dev account with test data: in WARN mode,
renaming the table really deletes it.

Checked with Node.js 22/24, TypeScript 7.0.2, aws-cdk-lib 2.278.0, aws-cdk 2.1149.0,
@aws-sdk/client-cloudformation 3.1182.0 and Vitest 5.1.2.
