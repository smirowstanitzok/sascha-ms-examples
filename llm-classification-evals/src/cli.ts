// src/cli.ts
import { readFileSync } from "node:fs";
import { bedrockClassifier, keywordClassifier } from "./classifier.js";
import { checkThresholds, formatReport, type Thresholds } from "./gate.js";
import { loadGoldSet, runEval } from "./runEval.js";

const offline = process.argv.includes("--offline");
const repeats = Number(process.env.REPEATS ?? (offline ? 1 : 3));

const examples = loadGoldSet("data/goldset.jsonl");
const thresholds = JSON.parse(readFileSync("eval-thresholds.json", "utf8")) as Thresholds;
const classify = offline ? keywordClassifier : bedrockClassifier();

console.log(`Starting eval with ${examples.length} examples, ${repeats} run(s), ${offline ? "keyword baseline" : "Bedrock"}\n`);

const reports = await runEval(examples, classify, { repeats });
reports.forEach((report, i) => {
  console.log(`--- Run ${i + 1} ---\n${formatReport(report)}\n`);
});

const problems = checkThresholds(reports, thresholds);
if (problems.length > 0) {
  console.error("Eval FAILED:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("Eval passed.");
