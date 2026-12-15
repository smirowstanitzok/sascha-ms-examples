// src/cli.ts
import { validateFile } from './validate.ts';
import { writeErrorReport } from './report.ts';
import { validateWithZod } from './schema-zod.ts';
import { validateWithValibot } from './schema-valibot.ts';

const [file = 'data/bikes.csv', engine = 'zod'] = process.argv.slice(2);
const validator = engine === 'valibot' ? validateWithValibot : validateWithZod;

const summary = await validateFile(file, { validator });
console.log(`Read: ${summary.rowsRead} rows, valid: ${summary.valid.length}, with errors: ${summary.rowsWithErrors}`);

if (summary.errors.length > 0) {
  const reportPath = file.replace(/\.csv$/i, '') + '-errors.csv';
  await writeErrorReport(reportPath, summary.errors);
  console.log(`Error report: ${reportPath}${summary.truncated ? ' (truncated)' : ''}`);
  process.exitCode = 1;
}
