// src/config.ts
// Central settings of the SCP baseline for the sandbox OU.

export interface SandboxConfig {
  /** The only Region in which sandbox accounts may create resources. */
  region: string;
  /** Prefix of the guard layer in the sandbox account (boundary, cleanup, budget). */
  guardPrefix: string;
  /** Name of the guard layer's CloudFormation stack. */
  guardStackName: string;
  /** Roles exempt from the locks (break glass and guard layer deployment). */
  exemptRoles: string[];
  /** Allowed EC2 instance types, in case an instance is ever needed. */
  allowedInstanceTypes: string[];
}

export const sandboxConfig: SandboxConfig = {
  region: 'eu-central-1',
  guardPrefix: 'sandbox-guard-',
  guardStackName: 'SandboxGuard',
  exemptRoles: [
    // Created by AWS Organizations when it creates an account
    'arn:aws:iam::*:role/OrganizationAccountAccessRole',
    // CDK bootstrap roles of the guard layer (qualifier sbxguard)
    'arn:aws:iam::*:role/cdk-sbxguard-*',
  ],
  allowedInstanceTypes: ['t4g.*', 't3.*'],
};
