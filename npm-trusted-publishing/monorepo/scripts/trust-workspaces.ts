// scripts/trust-workspaces.ts
// Links all public workspace packages to the release workflow.
// Without --apply the commands are only printed.
import { execFileSync } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { trustBefehle, type Workspace } from "./trust-befehle.ts";

const repo = process.env.TRUST_REPO ?? "";
const workflow = process.env.TRUST_WORKFLOW ?? "release.yml";
const umgebung = process.env.TRUST_ENV;
const anlegen = process.argv.includes("--apply");

const workspaces = JSON.parse(
  execFileSync("npm", ["query", ".workspace"], { encoding: "utf8" }),
) as Workspace[];

const befehle = trustBefehle(workspaces, { repo, workflow, umgebung, erlaubt: "publish" });
console.log(`${befehle.length} public packages found.`);

for (const [i, args] of befehle.entries()) {
  console.log(`npm ${args.join(" ")}`);
  if (!anlegen) continue;
  // npm asks for your 2FA code on the first call; it stays valid for a short time.
  execFileSync("npm", args, { stdio: "inherit" });
  if (i < befehle.length - 1) await pause(2000); // delay recommended by the npm docs
}

if (!anlegen) console.log("Preview only. To create the links: npm run trust:apply");
