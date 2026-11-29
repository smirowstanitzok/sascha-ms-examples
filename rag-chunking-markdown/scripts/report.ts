// scripts/report.ts
// Try it locally: npm run report -- docs/returns.md 120
import { readFileSync } from "node:fs";
import { chunkMarkdown } from "../src/chunker.ts";
import { buildReport } from "../src/report.ts";

const [file = "docs/returns.md", max = "400"] = process.argv.slice(2);
const maxTokens = Number(max);
const chunks = chunkMarkdown(readFileSync(file, "utf-8"), {
  source: file,
  maxTokens,
  overlapTokens: Math.floor(maxTokens * 0.15),
  minTokens: 30,
});
for (const c of chunks) {
  console.log(`#${c.index} ${c.id} ${c.tokens} tokens | ${c.headingPath.join(" > ")}`);
}
console.table(buildReport(chunks, maxTokens, 30));
