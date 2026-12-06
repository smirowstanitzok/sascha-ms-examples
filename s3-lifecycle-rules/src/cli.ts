// src/cli.ts
// Usage: npx tsx src/cli.ts <lifecycle.json> [--versioning Enabled|Suspended]
import { readFileSync } from 'node:fs';
import { checkLifecycle, type LifecycleConfiguration } from './lifecycle-check.ts';

const [file, ...rest] = process.argv.slice(2);
if (!file) {
  console.error('Usage: tsx src/cli.ts <lifecycle.json> [--versioning Enabled|Suspended]');
  process.exit(2);
}

const flag = rest.indexOf('--versioning');
const versioning = flag >= 0 ? (rest[flag + 1] as 'Enabled' | 'Suspended') : undefined;

const config = JSON.parse(readFileSync(file, 'utf8')) as LifecycleConfiguration;
const findings = checkLifecycle(config, { versioning });

const icons = { error: 'ERROR', warning: 'WARN ', info: 'INFO ' } as const;
for (const f of findings) {
  console.log(`${icons[f.severity]} ${f.code}${f.rule ? ` [${f.rule}]` : ''}: ${f.message}`);
}

const errors = findings.filter((f) => f.severity === 'error').length;
console.log(`\n${config.Rules.length} rules checked, ${errors} errors, ${findings.length - errors} notes.`);
process.exit(errors > 0 ? 1 : 0);
