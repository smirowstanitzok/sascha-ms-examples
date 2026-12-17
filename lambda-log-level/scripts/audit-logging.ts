// scripts/audit-logging.ts
import { LambdaClient, paginateListFunctions } from '@aws-sdk/client-lambda';
import { assessLoggingConfig, type Finding } from './assess.js';

const client = new LambdaClient({});
const findings: Finding[] = [];
let count = 0;

// Read-only: needs only lambda:ListFunctions
for await (const page of paginateListFunctions({ client }, {})) {
  for (const fn of page.Functions ?? []) {
    count += 1;
    findings.push(...assessLoggingConfig(fn));
  }
}

for (const f of findings) {
  console.log(`${f.severity.toUpperCase().padEnd(4)} ${f.functionName}: ${f.message}`);
}
console.log(`\n${count} functions checked, ${findings.filter((f) => f.severity === 'warn').length} warnings`);
process.exitCode = findings.some((f) => f.severity === 'warn') ? 1 : 0;
