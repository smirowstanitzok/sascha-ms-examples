// scripts/list-x86-functions.ts
import { LambdaClient, paginateListFunctions } from '@aws-sdk/client-lambda';

const client = new LambdaClient({});
const rows: Array<Record<string, string | number>> = [];

for await (const page of paginateListFunctions({ client }, {})) {
  for (const fn of page.Functions ?? []) {
    const arch = fn.Architectures?.[0] ?? 'x86_64';
    if (arch !== 'x86_64') continue;
    rows.push({
      name: fn.FunctionName ?? '?',
      runtime: fn.Runtime ?? 'container',
      packageType: fn.PackageType ?? 'Zip',
      layers: fn.Layers?.length ?? 0,
      memoryMb: fn.MemorySize ?? 0,
    });
  }
}

// Functions without layers and with a zip package are the easiest candidates
rows.sort((a, b) => Number(a.layers) - Number(b.layers));
console.table(rows);
console.log(`${rows.length} functions still run on x86_64`);
