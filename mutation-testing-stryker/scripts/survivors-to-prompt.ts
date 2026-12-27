// scripts/survivors-to-prompt.ts
// Reads the Stryker JSON report and writes a prompt that asks an AI assistant
// to explain surviving mutants. The AI explains, a human decides.
import { readFileSync, writeFileSync } from 'node:fs';

interface Position { line: number; column: number }
interface Mutant {
  id: string;
  mutatorName: string;
  replacement?: string;
  status: string;
  location: { start: Position; end: Position };
  coveredBy?: string[];
}
interface Report {
  files: Record<string, { source: string; mutants: Mutant[] }>;
  testFiles?: Record<string, { tests: { id: string; name: string }[] }>;
}

const reportPath = process.argv[2] ?? 'reports/mutation/mutation.json';
const outPath = process.argv[3] ?? 'reports/survivors-prompt.md';
const maxMutants = Number(process.env.MAX_MUTANTS ?? 10);

const report = JSON.parse(readFileSync(reportPath, 'utf8')) as Report;

const testNames = new Map<string, string>();
for (const file of Object.values(report.testFiles ?? {})) {
  for (const test of file.tests) testNames.set(test.id, test.name);
}

const sections: string[] = [];
for (const [fileName, file] of Object.entries(report.files)) {
  const lines = file.source.split('\n');
  for (const mutant of file.mutants) {
    if (mutant.status !== 'Survived' && mutant.status !== 'NoCoverage') continue;
    const { line } = mutant.location.start;
    const from = Math.max(1, line - 3);
    const to = Math.min(lines.length, line + 3);
    const context = lines
      .slice(from - 1, to)
      .map((text, i) => `${String(from + i).padStart(4)}${from + i === line ? ' >' : '  '} ${text}`)
      .join('\n');
    const tests = (mutant.coveredBy ?? []).map((id) => `- ${testNames.get(id) ?? id}`).join('\n') || '- (no test covers this line)';
    sections.push(
      [
        `### Mutant ${mutant.id}: ${mutant.mutatorName} (${mutant.status})`,
        `File: ${fileName}, line ${line}`,
        `Replacement: \`${mutant.replacement ?? '(removed)'}\``,
        '```ts',
        context,
        '```',
        'Tests that ran:',
        tests,
      ].join('\n'),
    );
  }
}

const header = `You are reviewing the results of a mutation testing run.
For each surviving mutant below:
1. Explain in one or two sentences why no test failed.
2. Classify it: "missing test case", "weak assertion" or "probably equivalent".
3. Suggest the smallest assertion or test input that would kill it.
Rules: Do not write or change any files. Do not suggest testing implementation details.
If a mutant looks equivalent, say so and explain why instead of inventing a test.`;

const selected = sections.slice(0, maxMutants);
writeFileSync(outPath, `${header}\n\n${selected.join('\n\n')}\n`);
console.log(`${sections.length} surviving mutant(s), ${selected.length} written to ${outPath}`);
