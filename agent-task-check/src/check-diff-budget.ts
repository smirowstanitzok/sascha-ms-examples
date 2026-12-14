// src/check-diff-budget.ts
// Usage: git diff --numstat origin/main...HEAD | node src/check-diff-budget.ts issue.md
import { readFileSync } from 'node:fs';
import { checkTask } from './rules.ts';
import { checkDiff } from './diff-budget.ts';

const issueFile = process.argv[2];
if (!issueFile) {
  console.error('Please pass the file containing the issue body.');
  process.exit(2);
}

const task = checkTask(readFileSync(issueFile, 'utf8'));
if (task.budget === null) {
  console.error('The issue has no valid diff budget.');
  process.exit(2);
}

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
const result = checkDiff(Buffer.concat(chunks).toString('utf8'), task.budget, task.offLimits);

for (const v of result.violations) console.log(`ERROR  ${v}`);
console.log(`${result.changed} changed lines, ${task.budget} allowed.`);
process.exitCode = result.ok ? 0 : 1;
