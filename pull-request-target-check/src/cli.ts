// src/cli.ts
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { scanWorkflow } from "./scan-workflows.ts";

const dir = process.argv[2] ?? ".github/workflows";
const files = (await readdir(dir)).filter((f) => /\.ya?ml$/.test(f));

let worst = 0;
for (const name of files) {
  const finding = scanWorkflow(name, await readFile(join(dir, name), "utf8"));
  if (finding.severity === "ok") continue;
  worst = Math.max(worst, finding.severity === "pwn-risk" ? 2 : 1);
  console.log(`${finding.severity.toUpperCase()}  ${name}`);
  for (const reason of finding.reasons) console.log(`  - ${reason}`);
}

if (worst === 0) console.log(`No pull_request_target workflows found in ${dir}.`);
// Exit code 2 = pwn risk, 1 = review needed, 0 = nothing found
process.exitCode = worst;
