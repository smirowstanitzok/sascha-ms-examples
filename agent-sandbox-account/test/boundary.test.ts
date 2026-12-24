// test/boundary.test.ts
import { describe, expect, it } from 'vitest';
import { App, Stack } from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { SandboxGuardStack } from '../lib/sandbox-guard-stack';

const app = new App();
const stack = new SandboxGuardStack(app, 'SandboxGuard', {
  env: { account: '111122223333', region: 'eu-central-1' },
  trustedPrincipalArn: 'arn:aws:iam::111122223333:role/developer',
  budgetEmail: 'team@example.com',
  monthlyBudgetUsd: 50,
  allowedRegion: 'eu-central-1',
});
const template = Template.fromStack(stack);

describe('SandboxGuardStack', () => {
  it('limits agent sessions to one hour and sets the boundary', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'agent-sandbox',
      MaxSessionDuration: 3600,
      PermissionsBoundary: Match.anyValue(),
    });
  });

  it('keeps the boundary policy below the 6,144 character limit', () => {
    const policy = Object.values(template.findResources('AWS::IAM::ManagedPolicy'))
      .find((r: any) => r.Properties.ManagedPolicyName === 'sandbox-guard-boundary') as any;
    const json = JSON.stringify(Stack.of(stack).resolve(policy.Properties.PolicyDocument));
    expect(json.replace(/\s/g, '').length).toBeLessThan(6144);
  });

  it('attaches the stop policy automatically at 100 percent', () => {
    template.hasResourceProperties('AWS::Budgets::BudgetsAction', {
      ActionType: 'APPLY_IAM_POLICY',
      ApprovalModel: 'AUTOMATIC',
      ActionThreshold: { Type: 'PERCENTAGE', Value: 100 },
    });
  });
});
