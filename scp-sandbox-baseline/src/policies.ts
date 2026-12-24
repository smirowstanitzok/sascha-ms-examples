// src/policies.ts
// Builds the three service control policies of the sandbox baseline as objects.
import type { SandboxConfig } from './config.js';

export interface Statement {
  Sid: string;
  Effect: 'Allow' | 'Deny';
  Action?: string | string[];
  NotAction?: string[];
  Resource: string | string[];
  Condition?: Record<string, Record<string, string | string[]>>;
}

export interface PolicyDocument {
  Version: '2012-10-17';
  Statement: Statement[];
}

export interface NamedPolicy {
  name: string;
  description: string;
  document: PolicyDocument;
}

// Global services run through us-east-1 and must not fail on the region lock
export const GLOBAL_SERVICES = [
  'iam:*', 'sts:*', 'organizations:*', 'account:*', 'cloudfront:*',
  'route53:*', 'waf:*', 'wafv2:*', 'support:*', 'health:*',
  'budgets:*', 'ce:*', 'cur:*', 'billing:*', 'trustedadvisor:*',
];

export function buildPolicies(cfg: SandboxConfig): NamedPolicy[] {
  const notExempt = { 'aws:PrincipalArn': cfg.exemptRoles };
  const p = cfg.guardPrefix;

  const regionGuard: NamedPolicy = {
    name: 'sandbox-region-guard',
    description: `Sandbox: only ${cfg.region} plus global services`,
    document: {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'DenyOutsideSandboxRegion',
          Effect: 'Deny',
          NotAction: GLOBAL_SERVICES,
          Resource: '*',
          Condition: {
            StringNotEquals: { 'aws:RequestedRegion': [cfg.region] },
            ArnNotLike: {
              ...notExempt,
              // Bedrock may route to other EU Regions through EU inference profiles
              'bedrock:InferenceProfileArn': [
                `arn:aws:bedrock:${cfg.region}:*:inference-profile/eu.*`,
              ],
            },
          },
        },
      ],
    },
  };

  const guardProtect: NamedPolicy = {
    name: 'sandbox-guard-protect',
    description: 'Sandbox: guard layer and boundaries cannot be changed',
    document: {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'DenyGuardChanges',
          Effect: 'Deny',
          Action: [
            'iam:Attach*', 'iam:Create*', 'iam:Delete*', 'iam:Detach*',
            'iam:PassRole', 'iam:Put*', 'iam:Tag*', 'iam:Untag*', 'iam:Update*',
            'lambda:Add*', 'lambda:Create*', 'lambda:Delete*', 'lambda:Put*',
            'lambda:Remove*', 'lambda:Update*',
            'events:Delete*', 'events:Disable*', 'events:Put*', 'events:Remove*',
            'budgets:Delete*', 'budgets:Modify*', 'budgets:Update*',
            'cloudformation:Delete*', 'cloudformation:Update*',
            'cloudformation:CreateChangeSet', 'cloudformation:ExecuteChangeSet',
          ],
          Resource: [
            `arn:aws:iam::*:role/${p}*`,
            `arn:aws:iam::*:policy/${p}*`,
            `arn:aws:lambda:*:*:function:${p}*`,
            `arn:aws:events:*:*:rule/${p}*`,
            `arn:aws:budgets::*:budget/${p}*`,
            `arn:aws:cloudformation:*:*:stack/${cfg.guardStackName}/*`,
            'arn:aws:cloudformation:*:*:stack/CDKToolkitGuard/*',
          ],
          Condition: { ArnNotLike: notExempt },
        },
        {
          Sid: 'DenyBoundaryRemoval',
          Effect: 'Deny',
          Action: ['iam:DeleteRolePermissionsBoundary', 'iam:DeleteUserPermissionsBoundary'],
          Resource: '*',
          Condition: { ArnNotLike: notExempt },
        },
      ],
    },
  };

  const costAndHygiene: NamedPolicy = {
    name: 'sandbox-cost-hygiene',
    description: 'Sandbox: no long-term costs, no long-lived keys, no root',
    document: {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'DenyRootUser',
          Effect: 'Deny',
          Action: '*',
          Resource: '*',
          Condition: { StringLike: { 'aws:PrincipalArn': ['arn:aws:iam::*:root'] } },
        },
        {
          Sid: 'DenyLeaveOrganization',
          Effect: 'Deny',
          Action: ['organizations:LeaveOrganization'],
          Resource: '*',
        },
        {
          Sid: 'DenyLongTermCommitments',
          Effect: 'Deny',
          Action: [
            'ec2:PurchaseReservedInstancesOffering', 'ec2:PurchaseHostReservation',
            'rds:PurchaseReservedDBInstancesOffering',
            'dynamodb:PurchaseReservedCapacityOfferings',
            'elasticache:PurchaseReservedCacheNodesOffering',
            'savingsplans:CreateSavingsPlan', 'shield:CreateSubscription',
            'route53domains:RegisterDomain', 'route53domains:TransferDomain',
            'aws-marketplace:Subscribe',
          ],
          Resource: '*',
        },
        {
          Sid: 'DenyLongLivedCredentials',
          Effect: 'Deny',
          Action: ['iam:CreateUser', 'iam:CreateAccessKey', 'iam:CreateLoginProfile'],
          Resource: '*',
          Condition: { ArnNotLike: notExempt },
        },
        {
          Sid: 'DenyLargeInstances',
          Effect: 'Deny',
          Action: ['ec2:RunInstances'],
          Resource: 'arn:aws:ec2:*:*:instance/*',
          Condition: { StringNotLike: { 'ec2:InstanceType': cfg.allowedInstanceTypes } },
        },
      ],
    },
  };

  return [regionGuard, guardProtect, costAndHygiene];
}

/** Compact JSON without whitespace, so no character is wasted. */
export function minify(doc: PolicyDocument): string {
  return JSON.stringify(doc);
}
