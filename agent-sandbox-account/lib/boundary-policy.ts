// lib/boundary-policy.ts
// Statements for the shared policy: it is both the agent's permission
// policy and the permissions boundary of every role in the sandbox.
import * as iam from 'aws-cdk-lib/aws-iam';

export const BOUNDARY_NAME = 'sandbox-guard-boundary';
export const GUARD_PREFIX = 'sandbox-guard-';

export interface BoundaryProps {
  account: string;
  region: string;
}

export function boundaryStatements({ account, region }: BoundaryProps): iam.PolicyStatement[] {
  const boundaryArn = `arn:aws:iam::${account}:policy/${BOUNDARY_NAME}`;

  return [
    // 1. Services the agent may use for serverless experiments
    new iam.PolicyStatement({
      sid: 'AllowServerlessServices',
      actions: [
        'lambda:*', 'dynamodb:*', 's3:*', 'sqs:*', 'sns:*', 'events:*',
        'scheduler:*', 'states:*', 'logs:*', 'apigateway:*', 'execute-api:*',
        'cloudwatch:*', 'xray:*', 'ssm:GetParameter*', 'ssm:PutParameter',
        'ssm:DeleteParameter', 'ssm:DescribeParameters', 'cloudformation:*',
        'iam:Get*', 'iam:List*', 'sts:GetCallerIdentity',
      ],
      resources: ['*'],
    }),
    // 2. CDK deployments run through the default bootstrap roles
    new iam.PolicyStatement({
      sid: 'AllowCdkBootstrapRoles',
      actions: ['sts:AssumeRole'],
      resources: [`arn:aws:iam::${account}:role/cdk-hnb659fds-*`],
    }),
    // 3. Roles may only be created and changed if they carry this boundary
    new iam.PolicyStatement({
      sid: 'AllowRoleChangesOnlyWithBoundary',
      actions: [
        'iam:CreateRole', 'iam:PutRolePermissionsBoundary',
        'iam:AttachRolePolicy', 'iam:DetachRolePolicy',
        'iam:PutRolePolicy', 'iam:DeleteRolePolicy', 'iam:DeleteRole',
        'iam:TagRole', 'iam:UntagRole', 'iam:UpdateAssumeRolePolicy',
      ],
      resources: [`arn:aws:iam::${account}:role/*`],
      conditions: { StringEquals: { 'iam:PermissionsBoundary': boundaryArn } },
    }),
    new iam.PolicyStatement({
      sid: 'AllowPassRole',
      actions: ['iam:PassRole'],
      resources: [`arn:aws:iam::${account}:role/*`],
    }),
    // 4. Hard limits: these denies win over every allow
    new iam.PolicyStatement({
      sid: 'DenyOutsideAllowedRegion',
      effect: iam.Effect.DENY,
      notActions: ['iam:*', 'sts:*', 'cloudfront:*', 'budgets:*', 'ce:*', 'support:*', 'health:*'],
      resources: ['*'],
      conditions: { StringNotEquals: { 'aws:RequestedRegion': [region] } },
    }),
    new iam.PolicyStatement({
      sid: 'DenyBoundaryRemoval',
      effect: iam.Effect.DENY,
      actions: ['iam:DeleteRolePermissionsBoundary'],
      resources: ['*'],
    }),
    // also protects the boundary policy itself (sandbox-guard-boundary)
    new iam.PolicyStatement({
      sid: 'DenyGuardResources',
      effect: iam.Effect.DENY,
      actions: ['iam:*', 'lambda:*', 'events:*', 'scheduler:*'],
      resources: [
        `arn:aws:iam::${account}:role/${GUARD_PREFIX}*`,
        `arn:aws:iam::${account}:policy/${GUARD_PREFIX}*`,
        `arn:aws:lambda:${region}:${account}:function:${GUARD_PREFIX}*`,
        `arn:aws:events:${region}:${account}:rule/${GUARD_PREFIX}*`,
      ],
    }),
    new iam.PolicyStatement({
      sid: 'DenyPassingPowerfulRoles',
      effect: iam.Effect.DENY,
      actions: ['iam:PassRole'],
      resources: [
        // the guard's own CloudFormation role is not bounded
        `arn:aws:iam::${account}:role/cdk-sbxguard-*`,
        `arn:aws:iam::${account}:role/OrganizationAccountAccessRole`,
      ],
    }),
    new iam.PolicyStatement({
      sid: 'DenyProtectedStacks',
      effect: iam.Effect.DENY,
      actions: ['cloudformation:*'],
      resources: [
        `arn:aws:cloudformation:${region}:${account}:stack/CDKToolkit*`,
        `arn:aws:cloudformation:${region}:${account}:stack/SandboxGuard*`,
      ],
    }),
    new iam.PolicyStatement({
      sid: 'DenyPublicFunctionUrls',
      effect: iam.Effect.DENY,
      actions: ['lambda:CreateFunctionUrlConfig', 'lambda:UpdateFunctionUrlConfig'],
      resources: ['*'],
      conditions: { StringEquals: { 'lambda:FunctionUrlAuthType': 'NONE' } },
    }),
    new iam.PolicyStatement({
      sid: 'DenyLongLivedCredentials',
      effect: iam.Effect.DENY,
      actions: ['iam:CreateUser', 'iam:CreateAccessKey', 'iam:CreateLoginProfile'],
      resources: ['*'],
    }),
  ];
}
