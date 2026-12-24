// scripts/simulate.ts
// Runs typical requests against the SCP hierarchy without attaching the policies.
// Needs AWS credentials with iam:SimulateCustomPolicy (free, changes nothing).
import { IAMClient, SimulateCustomPolicyCommand, type ContextEntry } from '@aws-sdk/client-iam';
import { sandboxConfig } from '../src/config.js';
import { buildPolicies, minify } from '../src/policies.js';

const FULL_ACCESS = JSON.stringify({
  Version: '2012-10-17',
  Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }],
});

const ACCOUNT = '111122223333';
const agentRole = `arn:aws:iam::${ACCOUNT}:role/agent-sandbox`;
const breakGlass = `arn:aws:iam::${ACCOUNT}:role/OrganizationAccountAccessRole`;

export interface Case {
  name: string;
  action: string;
  resource?: string;
  context: Record<string, string>;
  expect: 'allowed' | 'denied';
}

export const cases: Case[] = [
  { name: 'Lambda in Frankfurt', action: 'lambda:CreateFunction',
    context: { 'aws:RequestedRegion': 'eu-central-1', 'aws:PrincipalArn': agentRole }, expect: 'allowed' },
  { name: 'Lambda in Virginia', action: 'lambda:CreateFunction',
    context: { 'aws:RequestedRegion': 'us-east-1', 'aws:PrincipalArn': agentRole }, expect: 'denied' },
  { name: 'IAM as a global service', action: 'iam:GetRole',
    context: { 'aws:RequestedRegion': 'us-east-1', 'aws:PrincipalArn': agentRole }, expect: 'allowed' },
  { name: 'Break glass in Virginia', action: 'lambda:CreateFunction',
    context: { 'aws:RequestedRegion': 'us-east-1', 'aws:PrincipalArn': breakGlass }, expect: 'allowed' },
  { name: 'Bedrock via EU profile in Paris', action: 'bedrock:InvokeModel',
    resource: 'arn:aws:bedrock:eu-west-3::foundation-model/example-model',
    context: { 'aws:RequestedRegion': 'eu-west-3', 'aws:PrincipalArn': agentRole,
      'bedrock:InferenceProfileArn': `arn:aws:bedrock:eu-central-1:${ACCOUNT}:inference-profile/eu.example-model` },
    expect: 'allowed' },
  { name: 'Delete the cleanup function', action: 'lambda:DeleteFunction',
    resource: `arn:aws:lambda:eu-central-1:${ACCOUNT}:function:sandbox-guard-cleanup`,
    context: { 'aws:RequestedRegion': 'eu-central-1', 'aws:PrincipalArn': agentRole }, expect: 'denied' },
  { name: 'Delete own function', action: 'lambda:DeleteFunction',
    resource: `arn:aws:lambda:eu-central-1:${ACCOUNT}:function:bike-rental-api`,
    context: { 'aws:RequestedRegion': 'eu-central-1', 'aws:PrincipalArn': agentRole }, expect: 'allowed' },
  { name: 'Remove the boundary', action: 'iam:DeleteRolePermissionsBoundary',
    resource: agentRole,
    context: { 'aws:RequestedRegion': 'us-east-1', 'aws:PrincipalArn': agentRole }, expect: 'denied' },
  { name: 'Create an access key', action: 'iam:CreateAccessKey',
    context: { 'aws:RequestedRegion': 'us-east-1', 'aws:PrincipalArn': agentRole }, expect: 'denied' },
  { name: 'Buy a Savings Plan', action: 'savingsplans:CreateSavingsPlan',
    context: { 'aws:RequestedRegion': 'eu-central-1', 'aws:PrincipalArn': breakGlass }, expect: 'denied' },
  { name: 'Large EC2 instance', action: 'ec2:RunInstances',
    resource: `arn:aws:ec2:eu-central-1:${ACCOUNT}:instance/*`,
    context: { 'aws:RequestedRegion': 'eu-central-1', 'aws:PrincipalArn': agentRole,
      'ec2:InstanceType': 'p5.48xlarge' }, expect: 'denied' },
];

function toContext(values: Record<string, string>): ContextEntry[] {
  return Object.entries(values).map(([key, value]) => ({
    ContextKeyName: key,
    ContextKeyType: 'string',
    ContextKeyValues: [value],
  }));
}

async function main(): Promise<void> {
  const iam = new IAMClient({ region: 'us-east-1' });
  const scps = buildPolicies(sandboxConfig).map((p) => minify(p.document));
  let failures = 0;

  for (const c of cases) {
    const res = await iam.send(new SimulateCustomPolicyCommand({
      PolicyInputList: [FULL_ACCESS], // Identity with full permissions: only the SCPs restrict
      OrderedOrganizationPolicyInputList: [
        { ServiceControlPolicyInputList: [FULL_ACCESS] },          // Root
        { ServiceControlPolicyInputList: [FULL_ACCESS, ...scps] }, // Sandbox OU
        { ServiceControlPolicyInputList: [FULL_ACCESS] },          // Account
      ],
      ActionNames: [c.action],
      ResourceArns: c.resource ? [c.resource] : undefined,
      ContextEntries: toContext(c.context),
    }));
    // explicitDeny and implicitDeny both count as "denied"
    const raw = res.EvaluationResults?.[0]?.EvalDecision ?? 'unknown';
    const decision = raw.endsWith('Deny') ? 'denied' : raw;
    const ok = decision === c.expect;
    if (!ok) failures++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${c.name.padEnd(32)} expected ${c.expect.padEnd(7)} got ${raw}`);
  }

  if (failures > 0) {
    console.error(`${failures} case(s) did not match.`);
    process.exit(1);
  }
}

if (process.argv[1]?.endsWith('simulate.ts')) {
  await main();
}
