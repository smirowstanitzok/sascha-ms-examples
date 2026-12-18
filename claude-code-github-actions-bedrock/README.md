# Claude Code GitHub Actions: AI reviews via Amazon Bedrock

Example code for the article
**[Claude Code GitHub Actions: AI reviews via Amazon Bedrock](https://sascha-ms.de/en/claude-code-github-actions-bedrock)**
(German version: [Claude Code GitHub Actions: KI-Review über Amazon Bedrock](https://sascha-ms.de/2026/5983-claude-code-github-actions-bedrock)).

Claude Code reviews every pull request through `anthropics/claude-code-action`, authenticated against
Amazon Bedrock via GitHub OIDC. No Claude API key and no AWS access key are stored in the repository.
A small TypeScript review gate turns the structured review result into a check status.

## Files

| File | Purpose |
| --- | --- |
| `serverless.yml` | GitHub OIDC provider and IAM role that may invoke Claude on Bedrock (Serverless Framework v4, IAM resources only) |
| `workflows/claude-review.yml` | Review workflow. Copy it to `.github/workflows/claude-review.yml` in your repository |
| `scripts/review-gate.ts` | Review gate: parses `structured_output`, writes a job summary, fails in `enforce` mode |
| `scripts/review-gate.test.ts` | Tests for the review gate (`node:test`) |
| `CLAUDE.example.md` | Example review rules for a fictional bike rental. Rename to `CLAUDE.md` |

## Run

```bash
npm install
npm run typecheck
npm test
```

Deploy the IAM role (adjust `githubSubject`; repositories created after 15 July 2026 use
`repo:OWNER@OWNER-ID/REPO@REPO-ID`):

```bash
gh api repos/OWNER/REPO --jq '"\(.owner.id) \(.id)"'
serverless deploy --param="githubSubject=repo:OWNER/REPO"
```

Then add the secrets `AWS_ROLE_TO_ASSUME`, `APP_ID` and `APP_PRIVATE_KEY` and copy the workflow.

Check the Bedrock model ID for your region first:

```bash
aws bedrock list-inference-profiles --region eu-central-1 \
  --query "inferenceProfileSummaries[?contains(inferenceProfileId, 'claude')].inferenceProfileId" --output text
```

## Tested with

- Node.js 22.23 (type stripping, no build step), TypeScript 7.1.2
- `anthropics/claude-code-action@v1` (docs as of December 2026)
- CloudFormation template validated with cfn-lint; the workflow and the deployment were not run against a real AWS account

## Notes

- Protect `scripts/` and `.github/` with CODEOWNERS and branch protection, otherwise a PR can change the gate.
- Start with `REVIEW_GATE_MODE: warn` and switch to `enforce` once the findings are reliable.
