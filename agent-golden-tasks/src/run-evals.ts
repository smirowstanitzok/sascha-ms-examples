// src/run-evals.ts
import { writeFile, mkdir } from "node:fs/promises";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { parseArgs } from "node:util";
import { goldenTasks } from "../evals/golden-tasks.js";
import { runAgent } from "./agent.js";
import { grade, passHatK, type Grade } from "./graders.js";
import { BedrockModel } from "./model.js";
import { createRentalState, createToolHandlers } from "./rental.js";
import { RecordingModel } from "./replay.js";

const { values } = parseArgs({
  options: { trials: { type: "string", default: "3" }, record: { type: "boolean", default: false } },
});
const trials = Number(values.trials);
const modelId = process.env.MODEL_ID;
if (!modelId) throw new Error("MODEL_ID is missing");

const bedrock = new BedrockModel(new BedrockRuntimeClient({}), modelId);
const all: Grade[][] = [];
const lines = ["| Task | Suite | passed | avg score | avg tokens |", "|---|---|---|---|---|"];
let regressionFailed = false;

for (const task of goldenTasks) {
  const grades: Grade[] = [];
  let tokenSum = 0;
  for (let i = 0; i < trials; i++) {
    const state = createRentalState();
    const model = new RecordingModel(bedrock);
    const transcript = await runAgent(model, createToolHandlers(state), task.question, task.maxSteps + 2);
    const g = grade(task, transcript, state);
    grades.push(g);
    tokenSum += transcript.tokens;
    if (!g.passed) console.log(`✗ ${task.id} trial ${i + 1}:`, g.checks.filter((c) => !c.passed));
    if (values.record && i === 0) {
      await mkdir("fixtures", { recursive: true });
      await writeFile(`fixtures/${task.id}.json`, JSON.stringify(model.toRecording(), null, 2));
    }
  }
  all.push(grades);
  const passed = grades.filter((g) => g.passed).length;
  const avgScore = grades.reduce((s, g) => s + g.score, 0) / trials;
  lines.push(`| ${task.id} | ${task.suite} | ${passed}/${trials} | ${avgScore.toFixed(2)} | ${Math.round(tokenSum / trials)} |`);
  if (task.suite === "regression" && passed < trials) regressionFailed = true;
}

lines.push("", `pass^${trials} across all tasks: ${(passHatK(all) * 100).toFixed(0)} %`);
await writeFile("eval-report.md", lines.join("\n") + "\n");
console.log(lines.join("\n"));
// Regression tasks must pass in all trials, capability tasks only report
process.exitCode = regressionFailed ? 1 : 0;
