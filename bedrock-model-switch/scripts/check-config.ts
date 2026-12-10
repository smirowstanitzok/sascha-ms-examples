// scripts/check-config.ts
import { readFileSync } from 'node:fs';
import { parseModelConfig } from '../src/model-config.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: npx tsx scripts/check-config.ts <file.json>');
  process.exit(2);
}

try {
  const config = parseModelConfig(JSON.parse(readFileSync(file, 'utf8')));
  console.log('OK:', JSON.stringify(config));
} catch (error) {
  console.error('Error:', (error as Error).message);
  process.exit(1);
}
