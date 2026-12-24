# Service control policies: SCP baseline for sandbox accounts

Example code for the article
- English: [Service Control Policies: Lock Down Sandbox Accounts](https://sascha-ms.de/en/service-control-policies-sandbox-accounts)
- German: [Service Control Policies: Sandbox-Konten absichern](https://sascha-ms.de/2026/6650-service-control-policies-sandbox)

Three deny-only SCPs for a sandbox OU in AWS Organizations:

| Policy | What it does |
| --- | --- |
| `sandbox-region-guard` | Denies everything outside `eu-central-1`, except global services, the break glass role and Bedrock EU inference profiles |
| `sandbox-guard-protect` | Protects all `sandbox-guard-*` resources and the guard stacks, denies removing permissions boundaries |
| `sandbox-cost-hygiene` | Locks the root user, leaving the organization, long-term commitments, long-lived IAM keys and large EC2 instances |

## Files

| File | Purpose |
| --- | --- |
| `src/config.ts` | Region, guard prefix, exempt roles |
| `src/policies.ts` | Builds the three SCPs as objects |
| `scripts/write-policies.ts` | Writes `policies/*.json` for the Serverless Framework |
| `scripts/validate.ts` | Checks every SCP with IAM Access Analyzer (`ValidatePolicy`) |
| `scripts/simulate.ts` | Runs 11 scenarios against the SCP hierarchy with the IAM policy simulator (`SimulateCustomPolicy`) |
| `test/policies.test.ts` | Offline tests (Vitest) |
| `serverless.yml` | Deploys the SCPs with the Serverless Framework v4 |
| `cdk/` | The same stack with AWS CDK |

## Run it

```bash
npm install
npm run build:policies
npm run typecheck && npm test

# needs AWS credentials (free API calls, nothing is changed)
npm run validate
npm run simulate

# deploy from the management account
export SANDBOX_OU_ID=ou-xxxx-xxxxxxxx
serverless deploy --aws-profile management
# or
npx cdk deploy -c sandboxOuId=$SANDBOX_OU_ID --profile management
```

Attach new SCPs to a test OU with a single account first.

## Tested with

Node.js 22, TypeScript 5.9, Vitest 5.1, aws-cdk-lib 2.279, AWS SDK for JavaScript v3.1197 (`npm run typecheck`, `npm test`, `cdk synth`). The validate and simulate scripts and the deployment were not run against a real AWS account.
