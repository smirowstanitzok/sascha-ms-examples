# Security Hub for free: what AWS now gives away

Example code for the article:

- English: [Security Hub for free: what AWS now gives away](https://sascha-ms.de/en/security-hub-free)
- German: [Security Hub kostenlos: Was AWS jetzt verschenkt](https://sascha-ms.de/2026/5969-security-hub-kostenlos)

A small AWS CDK app that enables the free core of AWS Security Hub (without the Essentials plan) in three Regions, aggregates findings in a home Region, suppresses findings on sandbox resources with an automation rule and emails findings with severity High or above via EventBridge and SNS. GuardDuty can optionally be turned on as a first source of findings (paid).

## Files

| File | Purpose |
| --- | --- |
| `bin/app.ts` | CDK app: one stack per Region, home Region `eu-central-1` with the aggregator |
| `lib/security-hub-baseline-stack.ts` | Stack: `HubV2`, optional GuardDuty, `AggregatorV2`, `AutomationRuleV2`, EventBridge rule, SNS topic |
| `lib/finding-pattern.ts` | EventBridge pattern for `Findings Imported V2` with `severity_id >= 4` from the own Region |
| `test/security-hub-baseline-stack.test.ts` | Template assertions with Vitest |
| `scripts/print-pattern.ts` | Prints the pattern as JSON for `aws events test-event-pattern` |
| `events/sample-finding.json` | Heavily shortened, made-up sample event |

## Run

```bash
npm install
npm run typecheck
npm test
npx cdk synth -c alertEmail=team@example.com
```

Check the pattern (needs AWS credentials, creates nothing):

```bash
npx tsx scripts/print-pattern.ts eu-central-1 > pattern.json
aws events test-event-pattern --event-pattern file://pattern.json --event file://events/sample-finding.json
```

Deploy (all three Regions must be bootstrapped; confirm the SNS email in each Region):

```bash
npx cdk deploy --all -c alertEmail=team@example.com
# optionally with GuardDuty (paid):
npx cdk deploy --all -c alertEmail=team@example.com -c guardDuty=true
```

Security Hub itself is free, but it only shows findings once a source such as GuardDuty, Inspector or Security Hub CSPM is enabled. Those services are billed at their own prices.

## Tested with

- Node.js 22.23
- aws-cdk-lib 2.279.0, aws-cdk 2.1151.0
- TypeScript 7.1.2, Vitest 5.1.2, tsx 4.23.16
