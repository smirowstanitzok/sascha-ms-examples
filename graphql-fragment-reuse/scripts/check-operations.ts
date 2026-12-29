// scripts/check-operations.ts
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildSchema, parse } from 'graphql';
import { typeDefs } from '../src/schema.js';
import { DEFAULT_LIMIT, splitOperations, measureFragmentWork } from '../src/fragment-work.js';

const folder = process.argv[2] ?? 'operations';
const limit = Number(process.env.MAX_FRAGMENT_REUSE_WORK ?? DEFAULT_LIMIT);
const warnFrom = 0.5; // warn from 50 % of the limit

const schema = buildSchema(typeDefs);
let overLimit = 0;

for (const file of readdirSync(folder).filter((d) => d.endsWith('.graphql')).sort()) {
  const document = parse(readFileSync(join(folder, file), 'utf8'));
  for (const op of splitOperations(document)) {
    const work = measureFragmentWork(schema, op.document);
    const share = work === null ? Infinity : work / limit;
    const status = share > 1 ? 'TOO LARGE' : share >= warnFrom ? 'WARNING' : 'ok';
    if (share > 1) overLimit++;
    console.log(`${status.padEnd(9)} ${file} › ${op.name}: ${work ?? '> search limit'} of ${limit} units`);
  }
}

if (overLimit > 0) {
  console.error(`${overLimit} operation(s) exceed the limit.`);
  process.exit(1);
}
