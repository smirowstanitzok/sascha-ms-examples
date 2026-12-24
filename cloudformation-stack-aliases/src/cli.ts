// src/cli.ts
import { readFile } from "node:fs/promises";
import { CloudFormationClient } from "@aws-sdk/client-cloudformation";
import { planAliases } from "./plan.js";
import { applyActions, listStacks } from "./aws.js";

const apply = process.argv.includes("--apply");
const file = process.argv.find((a) => a.endsWith(".json")) ?? "aliases.json";

const wanted = JSON.parse(await readFile(file, "utf8")) as Record<string, string>;
const client = new CloudFormationClient({});
const actions = planAliases(await listStacks(client), wanted);

for (const a of actions) {
  const note = a.type === "set" ? "" : ` (${a.reason})`;
  console.log(`${a.type.toUpperCase().padEnd(5)} ${a.stack} -> ${a.alias}${note}`);
}

const errors = actions.filter((a) => a.type === "error");
if (errors.length > 0) {
  console.error(`\n${errors.length} error(s) – nothing will be changed.`);
  process.exit(1);
}
if (!apply) {
  console.log("\nDry run. Use --apply to set the aliases.");
} else {
  const done = await applyActions(client, actions);
  console.log(`\n${done.length} alias(es) set.`);
}
