// lib/sandbox-guard-stack.ts
// Guardrails for an AWS sandbox account in which AI agents may deploy.
import { Duration, Stack, StackProps } from 'aws-cdk-lib';
import * as budgets from 'aws-cdk-lib/aws-budgets';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import * as path from 'node:path';
import { BOUNDARY_NAME, GUARD_PREFIX, boundaryStatements } from './boundary-policy';

export interface SandboxGuardProps extends StackProps {
  trustedPrincipalArn: string;
  budgetEmail: string;
  monthlyBudgetUsd: number;
  allowedRegion: string;
}

export class SandboxGuardStack extends Stack {
  constructor(scope: Construct, id: string, props: SandboxGuardProps) {
    super(scope, id, props);

    // 1. Shared policy: permissions of the agent AND boundary for all its roles
    const boundary = new iam.ManagedPolicy(this, 'Boundary', {
      managedPolicyName: BOUNDARY_NAME,
      statements: boundaryStatements({ account: this.account, region: props.allowedRegion }),
    });

    // 2. The role the agent works with: short sessions, bounded permissions
    const agentRole = new iam.Role(this, 'AgentRole', {
      roleName: 'agent-sandbox',
      assumedBy: new iam.ArnPrincipal(props.trustedPrincipalArn),
      maxSessionDuration: Duration.hours(1),
      managedPolicies: [boundary],
      permissionsBoundary: boundary,
      description: 'Role for AI coding agents in the sandbox account',
    });

    // 3. Emergency brake: this policy is attached by AWS Budgets
    const stopPolicy = new iam.ManagedPolicy(this, 'StopPolicy', {
      managedPolicyName: `${GUARD_PREFIX}stop`,
      statements: [
        new iam.PolicyStatement({ effect: iam.Effect.DENY, actions: ['*'], resources: ['*'] }),
      ],
    });

    const budgetActionRole = new iam.Role(this, 'BudgetActionRole', {
      roleName: `${GUARD_PREFIX}budget-action`,
      assumedBy: new iam.ServicePrincipal('budgets.amazonaws.com'),
    });
    budgetActionRole.addToPolicy(new iam.PolicyStatement({
      actions: ['iam:AttachRolePolicy', 'iam:DetachRolePolicy'],
      resources: [agentRole.roleArn],
      conditions: { ArnEquals: { 'iam:PolicyARN': stopPolicy.managedPolicyArn } },
    }));

    const budgetName = `${GUARD_PREFIX}monthly`;
    const budget = new budgets.CfnBudget(this, 'Budget', {
      budget: {
        budgetName,
        budgetType: 'COST',
        timeUnit: 'MONTHLY',
        budgetLimit: { amount: props.monthlyBudgetUsd, unit: 'USD' },
      },
      notificationsWithSubscribers: [{
        notification: {
          notificationType: 'ACTUAL',
          comparisonOperator: 'GREATER_THAN',
          threshold: 50,
          thresholdType: 'PERCENTAGE',
        },
        subscribers: [{ subscriptionType: 'EMAIL', address: props.budgetEmail }],
      }],
    });

    const action = new budgets.CfnBudgetsAction(this, 'BudgetStopAction', {
      budgetName,
      actionType: 'APPLY_IAM_POLICY',
      approvalModel: 'AUTOMATIC',
      notificationType: 'ACTUAL',
      actionThreshold: { type: 'PERCENTAGE', value: 100 },
      executionRoleArn: budgetActionRole.roleArn,
      definition: {
        iamActionDefinition: {
          policyArn: stopPolicy.managedPolicyArn,
          roles: [agentRole.roleName],
        },
      },
      subscribers: [{ type: 'EMAIL', address: props.budgetEmail }],
    });
    action.node.addDependency(budget);

    // 4. Cleanup: delete every stack once its time-to-live is over
    const cleanupRole = new iam.Role(this, 'CleanupRole', {
      roleName: `${GUARD_PREFIX}cleanup`,
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [boundary],
    });
    cleanupRole.addToPolicy(new iam.PolicyStatement({
      actions: ['iam:PassRole'],
      resources: [`arn:aws:iam::${this.account}:role/cdk-hnb659fds-cfn-exec-role-*`],
    }));

    const logGroup = new logs.LogGroup(this, 'CleanupLogs', {
      logGroupName: `/aws/lambda/${GUARD_PREFIX}cleanup`,
      retention: logs.RetentionDays.ONE_MONTH,
    });

    const cleanup = new NodejsFunction(this, 'Cleanup', {
      functionName: `${GUARD_PREFIX}cleanup`,
      entry: path.join(__dirname, '..', 'lambda', 'cleanup.ts'),
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.minutes(2),
      role: cleanupRole,
      logGroup,
      environment: { DEFAULT_TTL_HOURS: '8', MAX_TTL_HOURS: '72', DRY_RUN: 'false' },
    });

    new events.Rule(this, 'CleanupSchedule', {
      ruleName: `${GUARD_PREFIX}cleanup-hourly`,
      schedule: events.Schedule.rate(Duration.hours(1)),
      targets: [new targets.LambdaFunction(cleanup)],
    });
  }
}
