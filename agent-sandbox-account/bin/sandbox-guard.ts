// bin/sandbox-guard.ts
// Deployed by an admin with its own bootstrap qualifier "sbxguard".
import { App, DefaultStackSynthesizer } from 'aws-cdk-lib';
import { SandboxGuardStack } from '../lib/sandbox-guard-stack';

const app = new App();
const ctx = (key: string): string => {
  const value = app.node.tryGetContext(key);
  if (value === undefined) throw new Error(`Context value "${key}" is missing (see cdk.json)`);
  return String(value);
};

new SandboxGuardStack(app, 'SandboxGuard', {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: ctx('allowedRegion') },
  synthesizer: new DefaultStackSynthesizer({ qualifier: 'sbxguard' }),
  trustedPrincipalArn: ctx('trustedPrincipalArn'),
  budgetEmail: ctx('budgetEmail'),
  monthlyBudgetUsd: Number(ctx('monthlyBudgetUsd')),
  allowedRegion: ctx('allowedRegion'),
});
