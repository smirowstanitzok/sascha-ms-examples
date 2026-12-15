// test/architecture.test.ts
// Guard test: core and use cases must import neither AWS nor adapters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const filesIn = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? filesIn(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
  );

const forbidden = [/from '@aws-sdk\//, /from 'aws-lambda'/, /\/adapters\//, /composition/];

for (const dir of ['src/domain', 'src/application']) {
  test(`${dir} stays free of infrastructure`, () => {
    for (const file of filesIn(dir)) {
      const source = readFileSync(file, 'utf8');
      for (const rule of forbidden) {
        assert.doesNotMatch(source, rule, `${file} violates the rule ${rule}`);
      }
    }
  });
}
