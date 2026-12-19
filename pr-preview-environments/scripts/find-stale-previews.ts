// scripts/find-stale-previews.ts
// Finds preview stacks whose pull request is closed or that are older than MAX_AGE_HOURS.
import { CloudFormationClient, paginateDescribeStacks } from '@aws-sdk/client-cloudformation';

export interface PreviewStack {
  stackName: string;
  prNumber: number;
  createdAt: Date;
}

export function selectStaleStacks(
  stacks: PreviewStack[],
  openPrNumbers: Set<number>,
  now: Date,
  maxAgeHours: number,
): PreviewStack[] {
  const maxAgeMs = maxAgeHours * 60 * 60 * 1000;
  return stacks.filter(
    (s) => !openPrNumbers.has(s.prNumber) || now.getTime() - s.createdAt.getTime() > maxAgeMs,
  );
}

async function listPreviewStacks(service: string): Promise<PreviewStack[]> {
  const cfn = new CloudFormationClient({});
  const result: PreviewStack[] = [];
  for await (const page of paginateDescribeStacks({ client: cfn }, {})) {
    for (const stack of page.Stacks ?? []) {
      const tags = Object.fromEntries((stack.Tags ?? []).map((t) => [t.Key, t.Value]));
      if (tags.preview !== 'true' || tags.service !== service) continue;
      if (stack.StackStatus === 'DELETE_IN_PROGRESS') continue;
      const prNumber = Number(tags['pr-number']);
      if (!Number.isInteger(prNumber) || !stack.StackName || !stack.CreationTime) continue;
      result.push({ stackName: stack.StackName, prNumber, createdAt: stack.CreationTime });
    }
  }
  return result;
}

async function listOpenPullRequests(repo: string, token: string): Promise<Set<number>> {
  const numbers = new Set<number>();
  for (let page = 1; page <= 10; page++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=100&page=${page}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`GitHub API responded with ${res.status}`);
    const pulls = (await res.json()) as Array<{ number: number }>;
    pulls.forEach((p) => numbers.add(p.number));
    if (pulls.length < 100) break;
  }
  return numbers;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const repo = process.env.GITHUB_REPOSITORY ?? '';
  const token = process.env.GITHUB_TOKEN ?? '';
  const maxAge = Number(process.env.MAX_AGE_HOURS ?? '72');
  const [stacks, open] = await Promise.all([listPreviewStacks('kursbuch-api'), listOpenPullRequests(repo, token)]);
  const stale = selectStaleStacks(stacks, open, new Date(), maxAge);
  // One stage per line, e.g. "pr-17"; the workflow removes each of them
  console.log(stale.map((s) => `pr-${s.prNumber}`).join('\n'));
}
