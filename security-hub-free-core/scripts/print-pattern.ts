// scripts/print-pattern.ts
// Prints the event pattern as JSON, e.g. for “aws events test-event-pattern”.
import { criticalFindingPattern } from '../lib/finding-pattern.ts';

const region = process.argv[2] ?? 'eu-central-1';
console.log(JSON.stringify(criticalFindingPattern(region), null, 2));
