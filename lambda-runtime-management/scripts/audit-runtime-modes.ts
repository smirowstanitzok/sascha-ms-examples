// scripts/audit-runtime-modes.ts
import {
  LambdaClient,
  GetRuntimeManagementConfigCommand,
  paginateListFunctions,
} from '@aws-sdk/client-lambda';
import { assess, type Finding, type Mode } from './classify.ts';

const maxDays = Number(process.env.MAX_DAYS ?? '30');
const client = new LambdaClient({});

async function main(): Promise<void> {
  const findings: Finding[] = [];
  for await (const page of paginateListFunctions({ client }, {})) {
    for (const fn of page.Functions ?? []) {
      const name = fn.FunctionName!;
      const packageType = fn.PackageType === 'Image' ? 'Image' : 'Zip';
      let mode: Mode | undefined;
      if (packageType === 'Zip') {
        const cfg = await client.send(new GetRuntimeManagementConfigCommand({ FunctionName: name }));
        mode = cfg.UpdateRuntimeOn as Mode | undefined;
      }
      findings.push(assess({ name, packageType, mode, lastModified: fn.LastModified! }, maxDays));
    }
  }
  const order = { warning: 0, notice: 1, ok: 2 } as const;
  findings.sort((a, b) => order[a.level] - order[b.level] || a.name.localeCompare(b.name));
  for (const f of findings) {
    console.log(`${f.level.toUpperCase().padEnd(8)} ${f.name.padEnd(40)} ${f.text}`);
  }
  // Exit code 1 on warnings, so a pipeline or cron job can raise an alert
  process.exitCode = findings.some((f) => f.level === 'warning') ? 1 : 0;
}

await main();
