// .claude/hooks/protect-guardrails.mjs
// PreToolUse hook: prevents the agent from rewriting its own guardrails
import path from "node:path";
import { projectDirFrom, readHookInput } from "./architecture-lib.mjs";

const PROTECTED = [".dependency-cruiser.cjs", ".claude/settings.json", ".claude/hooks/"];

const input = await readHookInput();
const filePath = input.tool_input?.file_path;
if (!filePath) process.exit(0);

const projectDir = projectDirFrom(input);
const relative = path.relative(projectDir, path.resolve(projectDir, filePath)).split(path.sep).join("/");

if (PROTECTED.some((entry) => relative === entry || (entry.endsWith("/") && relative.startsWith(entry)))) {
  // Exit code 2 on PreToolUse: the tool call is blocked, stderr goes to Claude
  console.error(`${relative} is one of the architecture guardrails and is not changed by the agent. Propose the change in the chat instead.`);
  process.exit(2);
}
process.exit(0);
