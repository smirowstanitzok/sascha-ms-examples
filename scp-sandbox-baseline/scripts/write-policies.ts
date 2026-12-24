// scripts/write-policies.ts
// Writes the policies as JSON to policies/ for serverless.yml and for reviews.
import { mkdirSync, writeFileSync } from 'node:fs';
import { sandboxConfig } from '../src/config.js';
import { buildPolicies, minify } from '../src/policies.js';

mkdirSync('policies', { recursive: true });
for (const policy of buildPolicies(sandboxConfig)) {
  const file = `policies/${policy.name}.json`;
  writeFileSync(file, JSON.stringify(policy.document, null, 2) + '\n');
  console.log(`${file}: ${minify(policy.document).length} characters (compact)`);
}
