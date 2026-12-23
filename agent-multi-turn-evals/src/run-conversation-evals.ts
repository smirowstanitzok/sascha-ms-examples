// src/run-conversation-evals.ts
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { scenarios } from "../evals/scenarios.js";
import { runConversation } from "./conversation.js";
import { gradeConversation, passHatK, type Grade } from "./conversation-graders.js";
import { BedrockModel } from "./model.js";
import { createRentalState, createToolHandlers } from "./rental.js";

const { values } = parseArgs({ options: { trials: { type: "string", default: "3" } } });
const trials = Number(values.trials);
const agentModelId = process.env.AGENT_MODEL_ID;
const userModelId = process.env.USER_MODEL_ID;
if (!agentModelId || !userModelId) throw new Error("Set AGENT_MODEL_ID and USER_MODEL_ID");

const client = new BedrockRuntimeClient({});
const agentModel = new BedrockModel(client, agentModelId);
const userModel = new BedrockModel(client, userModelId); // deliberately a different model

const all: Grade[][] = [];
const lines = ["| Scenario | Suite | passed | invalid | avg replies | avg tokens agent/customer |", "|---|---|---|---|---|---|"];
let regressionFailed = false;

for (const s of scenarios) {
  const grades: Grade[] = [];
  let turns = 0;
  const tok = { agent: 0, user: 0 };
  for (let i = 0; i < trials; i++) {
    const state = createRentalState();
    const c = await runConversation(s.persona, agentModel, userModel, createToolHandlers(state), s.maxAgentTurns + 2);
    const g = gradeConversation(s, c, state);
    grades.push(g);
    turns += c.agentTurns;
    tok.agent += c.tokens.agent;
    tok.user += c.tokens.user;
    if (!g.passed) {
      console.log(`✗ ${s.id} trial ${i + 1} (${c.endReason}):`, g.checks.filter((x) => !x.passed));
      console.log(c.lines.map((l) => `  ${l.speaker}: ${l.text}`).join("\n"));
    }
  }
  all.push(grades);
  const valid = grades.filter((g) => g.valid);
  const passed = valid.filter((g) => g.passed).length;
  lines.push(
    `| ${s.id} | ${s.suite} | ${passed}/${valid.length} | ${trials - valid.length} | ${(turns / trials).toFixed(1)} | ${Math.round(tok.agent / trials)}/${Math.round(tok.user / trials)} |`,
  );
  if (s.suite === "regression" && (passed < valid.length || valid.length === 0)) regressionFailed = true;
}

lines.push("", `pass^${trials} across all scenarios: ${(passHatK(all) * 100).toFixed(0)} %`);
await writeFile("conversation-report.md", lines.join("\n") + "\n");
console.log(lines.join("\n"));
process.exitCode = regressionFailed ? 1 : 0;
