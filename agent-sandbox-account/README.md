# AWS sandbox account for AI agents

Guardrails for an AWS account in which AI coding agents such as Claude Code may deploy on their own: a shared permissions boundary, a short-lived agent role, an AWS Budgets action as an emergency brake and an hourly Lambda function that deletes expired CloudFormation stacks.

- English article: [AWS Sandbox Account for AI Agents: Safe Access](https://sascha-ms.de/en/aws-sandbox-account-ai-agents)
- German article: [Sandbox-Konto für KI-Agenten: AWS-Zugriff mit Grenzen](https://sascha-ms.de/2026/6634-sandbox-konto-ki-agenten)

## Files

| File | Purpose |
| --- | --- |
| `bin/sandbox-guard.ts` | CDK app entry, uses its own bootstrap qualifier `sbxguard` |
| `lib/boundary-policy.ts` | Statements of the shared permissions boundary `sandbox-guard-boundary` |
| `lib/sandbox-guard-stack.ts` | Agent role, budget with stop action, cleanup Lambda and hourly schedule |
| `lambda/cleanup.ts` | Deletes stacks whose `sandbox-ttl-hours` (default 8, max 72) are over |
| `test/cleanup.test.ts` | Unit tests for the deletion rules |
| `test/boundary.test.ts` | Template assertions, including the 6,144 character policy limit |
| `examples/trust.json` | Trust policy used for the manual guardrail checks |
| `cdk.json` | Context values (placeholders) and toolkit stack name |

## Run locally (no AWS access needed)

```bash
npm install
npx tsc --noEmit
npx vitest run
CDK_DEFAULT_ACCOUNT=111122223333 npx cdk synth
```

## Deploy (as admin in an empty sandbox account)

```bash
export SANDBOX=123456789012
npx cdk bootstrap aws://$SANDBOX/eu-central-1 --qualifier sbxguard --toolkit-stack-name CDKToolkitGuard
npx cdk deploy SandboxGuard
npx cdk bootstrap aws://$SANDBOX/eu-central-1 --custom-permissions-boundary sandbox-guard-boundary --toolkit-stack-name CDKToolkit
```

Replace the placeholder values in `cdk.json` first. Never put production data or credentials for other accounts into the sandbox.

## Tested with

Node.js 22, TypeScript 5.9, aws-cdk-lib 2.279.0, aws-cdk CLI 2.1152.0, @aws-sdk/client-cloudformation 3.1197.0, Vitest 3.2 (December 2026).
