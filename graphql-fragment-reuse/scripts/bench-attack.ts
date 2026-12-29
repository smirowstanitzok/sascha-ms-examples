// scripts/bench-attack.ts
import { execute, parse, validate } from 'graphql';
import { makeExecutableSchema } from './schema-with-resolvers.js';
import { doublingQuery } from '../test/attack.js';

// Usage: npx tsx scripts/bench-attack.ts 16 [limit]
// limit "Infinity" simulates the behaviour before GraphQL.js 16.16.0.
const levels = Number(process.argv[2] ?? 16);
const limit = Number(process.argv[3] ?? 50_000);
const schema = makeExecutableSchema();
const source = doublingQuery(levels);
const document = parse(source);

const errors = validate(schema, document, undefined, { maxFragmentReuseWork: limit });
if (errors.length > 0) {
  console.log(`Query with ${source.length} bytes rejected: ${errors[0].message}`);
} else {
  const start = performance.now();
  const result = await execute({ schema, document: document });
  const duration = Math.round(performance.now() - start);
  const size = JSON.stringify(result).length;
  console.log(`Query with ${source.length} bytes executed: ${duration} ms, response ${(size / 1e6).toFixed(1)} MB`);
}
