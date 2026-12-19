// scripts/stage-name.ts
// Builds the stage name for a pull request and checks the AWS name limits.

export const LIMITS = {
  lambdaFunctionName: 64,
  iamRoleName: 64,
  cloudFormationStackName: 128,
} as const;

export function stageForPullRequest(prNumber: number): string {
  if (!Number.isInteger(prNumber) || prNumber < 1) {
    throw new Error(`Invalid PR number: ${prNumber}`);
  }
  return `pr-${prNumber}`;
}

export interface NameCheck {
  name: string;
  length: number;
  limit: number;
  ok: boolean;
}

// Mirrors the default names of the Serverless Framework:
// <service>-<stage>-<function> and <service>-<stage>-<region>-lambdaRole
export function checkNames(service: string, stage: string, region: string, functions: string[]): NameCheck[] {
  const entries: Array<[string, number]> = [
    [`${service}-${stage}`, LIMITS.cloudFormationStackName],
    [`${service}-${stage}-${region}-lambdaRole`, LIMITS.iamRoleName],
    ...functions.map((fn): [string, number] => [`${service}-${stage}-${fn}`, LIMITS.lambdaFunctionName]),
  ];
  return entries.map(([name, limit]) => ({ name, length: name.length, limit, ok: name.length <= limit }));
}

// CLI: npx tsx scripts/stage-name.ts 123
if (import.meta.url === `file://${process.argv[1]}`) {
  const stage = stageForPullRequest(Number(process.argv[2]));
  const checks = checkNames('kursbuch-api', stage, 'eu-central-1', ['listKurse', 'createKurs']);
  for (const c of checks) {
    console.log(`${c.ok ? 'OK  ' : 'TOO LONG'} ${c.length}/${c.limit} ${c.name}`);
  }
  if (checks.some((c) => !c.ok)) process.exit(1);
  console.log(stage);
}
