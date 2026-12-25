// scripts/check-refactor.ts
// Pre-check for a CloudFormation stack refactor.
// Usage: npx tsx scripts/check-refactor.ts --before old.yaml --after new-a.yaml new-b.yaml
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

// Translate short forms like !Ref or !GetAtt into plain objects.
const fns = ['Base64', 'Cidr', 'FindInMap', 'GetAtt', 'GetAZs', 'ImportValue', 'Join',
  'Select', 'Split', 'Sub', 'Transform', 'And', 'Equals', 'If', 'Not', 'Or'];
const customTags = [
  { tag: '!Ref', resolve: (v: string) => ({ Ref: v }) },
  { tag: '!Condition', resolve: (v: string) => ({ Condition: v }) },
  ...fns.flatMap((name) => {
    const key = `Fn::${name}`;
    return [
      { tag: `!${name}`, resolve: (v: unknown) =>
        ({ [key]: name === 'GetAtt' && typeof v === 'string' ? v.split('.') : v }) },
      { tag: `!${name}`, collection: 'seq' as const, resolve: (v: any) => ({ [key]: v.toJSON() }) },
      { tag: `!${name}`, collection: 'map' as const, resolve: (v: any) => ({ [key]: v.toJSON() }) },
    ];
  }),
];

// Excerpt from the list of unsupported types, focused on serverless.
// The full list is in the CloudFormation User Guide.
export const UNSUPPORTED = new Set([
  'AWS::ApiGateway::BasePathMapping', 'AWS::ApiGateway::Method',
  'AWS::CertificateManager::Certificate', 'AWS::CloudFormation::CustomResource',
  'AWS::CloudFormation::WaitCondition', 'AWS::CloudFormation::WaitConditionHandle',
  'AWS::DynamoDB::GlobalTable', 'AWS::Lambda::EventInvokeConfig',
  'AWS::Route53::RecordSet', 'AWS::Route53::RecordSetGroup',
  'AWS::StepFunctions::StateMachineVersion', 'AWS::Synthetics::Canary',
  'AWS::WAFv2::WebACL', 'AWS::WAFv2::IPSet', 'AWS::WAFv2::RuleGroup',
]);
const STATEFUL = /^AWS::(DynamoDB::Table|S3::Bucket|RDS::DB\w+|SQS::Queue|Logs::LogGroup|Cognito::UserPool)$/;

type Resource = { Type: string; DeletionPolicy?: string; [k: string]: unknown };
type Template = { Resources?: Record<string, Resource> };

export function loadTemplate(text: string): Template {
  return parse(text, { customTags }) as Template;
}

export type Finding = { level: 'ERROR' | 'WARNING'; message: string };

export function check(before: Template[], after: Template[]): Finding[] {
  const findings: Finding[] = [];
  const ids = (ts: Template[]) => ts.flatMap((t) => Object.keys(t.Resources ?? {}));
  const oldIds = new Set(ids(before));
  const newIds = new Set(ids(after));

  // A refactor must not create or delete anything.
  for (const id of oldIds) if (!newIds.has(id))
    findings.push({ level: 'ERROR', message: `${id} is missing afterwards (renamed? then add a mapping)` });
  for (const id of newIds) if (!oldIds.has(id))
    findings.push({ level: 'ERROR', message: `${id} is new (renamed? then add a mapping)` });

  for (const t of after) {
    for (const [id, res] of Object.entries(t.Resources ?? {})) {
      if (UNSUPPORTED.has(res.Type))
        findings.push({ level: 'ERROR', message: `${id}: ${res.Type} cannot be moved` });
      if (JSON.stringify(res).includes('AWS::StackName'))
        findings.push({ level: 'ERROR', message: `${id} uses AWS::StackName` });
      if (STATEFUL.test(res.Type) && res.DeletionPolicy !== 'Retain')
        findings.push({ level: 'WARNING', message: `${id}: ${res.Type} without DeletionPolicy Retain` });
    }
  }
  return findings;
}

// Only run when the file is started directly (not in tests).
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const split = args.indexOf('--after');
  const read = (files: string[]) => files.map((f) => loadTemplate(readFileSync(f, 'utf8')));
  const before = read(args.slice(1, split));
  const after = read(args.slice(split + 1));
  const findings = check(before, after);
  for (const f of findings) console.log(`${f.level}: ${f.message}`);
  if (findings.length === 0) console.log('OK: no issues found');
  process.exit(findings.some((f) => f.level === 'ERROR') ? 1 : 0);
}
