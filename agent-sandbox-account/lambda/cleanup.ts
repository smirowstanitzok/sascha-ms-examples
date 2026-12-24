// lambda/cleanup.ts
// Deletes CloudFormation stacks in the sandbox once their time-to-live is over.
import {
  CloudFormationClient,
  DeleteStackCommand,
  paginateDescribeStacks,
  type Stack,
} from '@aws-sdk/client-cloudformation';

export const TTL_TAG = 'sandbox-ttl-hours';
const PROTECTED_PREFIXES = ['CDKToolkit', 'SandboxGuard'];
const SKIP_STATUSES = new Set(['DELETE_COMPLETE', 'DELETE_IN_PROGRESS']);

export interface CleanupOptions {
  now: Date;
  defaultTtlHours: number;
  maxTtlHours: number;
}

export interface StackDecision {
  stackName: string;
  ageHours: number;
  ttlHours: number;
}

/** Reads the TTL from the tag and keeps it between 1 hour and maxTtlHours. */
export function ttlFor(stack: Stack, opts: CleanupOptions): number {
  const raw = stack.Tags?.find((t) => t.Key === TTL_TAG)?.Value;
  const parsed = raw === undefined ? NaN : Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return opts.defaultTtlHours;
  return Math.min(Math.max(parsed, 1), opts.maxTtlHours);
}

/** Pure function: which stacks are expired? Easy to test without AWS. */
export function selectExpiredStacks(stacks: Stack[], opts: CleanupOptions): StackDecision[] {
  return stacks
    .filter((s) => s.StackName && s.CreationTime && s.StackStatus)
    .filter((s) => !PROTECTED_PREFIXES.some((p) => s.StackName!.startsWith(p)))
    .filter((s) => !SKIP_STATUSES.has(s.StackStatus!))
    .filter((s) => !s.StackStatus!.endsWith('_IN_PROGRESS'))
    .filter((s) => !s.ParentId) // nested stacks are deleted together with their parent
    .map((s) => ({
      stackName: s.StackName!,
      ageHours: (opts.now.getTime() - s.CreationTime!.getTime()) / 3_600_000,
      ttlHours: ttlFor(s, opts),
    }))
    .filter((d) => d.ageHours > d.ttlHours);
}

const cfn = new CloudFormationClient({});

export async function handler(): Promise<{ deleted: string[]; dryRun: boolean }> {
  const dryRun = process.env.DRY_RUN === 'true';
  const opts: CleanupOptions = {
    now: new Date(),
    defaultTtlHours: Number(process.env.DEFAULT_TTL_HOURS ?? '8'),
    maxTtlHours: Number(process.env.MAX_TTL_HOURS ?? '72'),
  };

  const stacks: Stack[] = [];
  for await (const page of paginateDescribeStacks({ client: cfn }, {})) {
    stacks.push(...(page.Stacks ?? []));
  }

  const expired = selectExpiredStacks(stacks, opts);
  for (const d of expired) {
    console.log(JSON.stringify({ msg: 'stack expired', ...d, dryRun }));
    if (!dryRun) {
      await cfn.send(new DeleteStackCommand({ StackName: d.stackName }));
    }
  }
  return { deleted: expired.map((d) => d.stackName), dryRun };
}
