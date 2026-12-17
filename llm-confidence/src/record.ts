// src/record.ts
// Draws k samples for every email in the gold set and stores them as JSONL.
import { readFileSync, writeFileSync } from "node:fs";
import { isLabel } from "./labels.js";
import { sampleLabels } from "./sampler.js";

const goldFile = process.argv[2] ?? "data/gold.jsonl";
const outFile = process.argv[3] ?? "data/samples.jsonl";
const k = Number(process.env.SAMPLES ?? 5);

const lines = readFileSync(goldFile, "utf8").split("\n").filter((l) => l.trim());
const out: string[] = [];

for (const line of lines) {
  const { id, text, label } = JSON.parse(line) as { id: string; text: string; label: string };
  if (!isLabel(label)) throw new Error(`Unknown label in ${id}: ${label}`);
  const samples = await sampleLabels(text, k);
  out.push(JSON.stringify({ id, gold: label, samples }));
  console.log(`${id}: ${samples.map((s) => s ?? "–").join(", ")}`);
}

writeFileSync(outFile, out.join("\n") + "\n");
console.log(`${out.length} emails with ${k} samples each saved to ${outFile}`);
