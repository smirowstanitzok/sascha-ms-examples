// src/scan-cli.ts
// Usage: npm run scan -- --regions eu-central-1,eu-west-1 --warn-days 180 > runtimes.csv
import { enabledRegions, scanRegion, sortRows, summarize, toCsv } from "./inventory.js";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

const warnDays = Number(arg("warn-days") ?? 180);
const regions = arg("regions")?.split(",") ?? (await enabledRegions());

const results = await Promise.allSettled(regions.map((r) => scanRegion(r, new Date(), warnDays)));
const rows = results.flatMap((r, i) => {
  if (r.status === "fulfilled") return r.value;
  console.error(`Region ${regions[i]} skipped: ${(r.reason as Error).message}`);
  return [];
});

const sorted = sortRows(rows);
console.log(toCsv(sorted));
console.error(`\n${rows.length} functions/versions checked in ${regions.length} Regions.\n${summarize(sorted)}`);
