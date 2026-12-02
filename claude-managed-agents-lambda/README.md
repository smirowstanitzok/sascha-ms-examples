# Claude Managed Agents on Bedrock: Run Agents from Lambda

An agent from Claude Managed Agents on Amazon Bedrock (preview) writes a weekly report for a fictional bookshop. EventBridge Scheduler starts a session every Monday, a collector Lambda answers the custom tool `get_weekly_sales` and stores the finished report in DynamoDB.

- Article (EN): https://sascha-ms.de/en/claude-managed-agents-bedrock-lambda
- Artikel (DE): https://sascha-ms.de/2026/4664-claude-managed-agents-bedrock-lambda

## Files

| File | Purpose |
|---|---|
| `agent.json` | Agent definition with built-in toolset and the custom tool `get_weekly_sales` |
| `serverless.yml` | Serverless Framework v4: two functions with EventBridge Scheduler, DynamoDB job table |
| `src/cma-client.ts` | Minimal SigV4-signed client for the Claude Managed Agents API on Bedrock |
| `src/start-report.ts` | Starter: idempotent job, session, first `user.message` |
| `src/collect-report.ts` | Collector: checks session status, answers custom tools, stores the report |
| `src/sales-data.ts` | Demo data and ISO week helper |
| `src/sales-data.test.ts` | Tests for the ISO week helper |

## Prerequisites

Set up Claude Managed Agents in your account first (session role, tool runner image, AgentCore Runtime, `ClaudeManagedAgentsCaller` policy) as described in the article and the AWS docs. Keep everything in one Region, e.g. `eu-central-1`, and use model IDs with a Region prefix such as `eu.anthropic.claude-sonnet-5-5`.

## Run

```bash
npm install
npm run typecheck
npm test

# create the agent (put your account ID into role_arn first), see the cma() helper in the article
AGENT_ID=$(cma POST agents -d @agent.json | jq -r .id)

serverless deploy --param="agentId=${AGENT_ID}" --param="runtimeArn=${RUNTIME_ARN}"
serverless invoke -f startReport
```

## Clean up

```bash
serverless remove
cma POST "agents/${AGENT_ID}/archive"
```

The ECR image, CloudWatch logs and the AgentCore Runtime cost money even when idle. Delete the setup stack when you are done.

## Tested with

Node.js 22/24, TypeScript 5.9, @smithy/signature-v4 5.7.5, AWS SDK for JavaScript v3.1183, Serverless Framework v4. The API is in preview (`anthropic-beta: managed-agents-2026-04-01`) and may change.
