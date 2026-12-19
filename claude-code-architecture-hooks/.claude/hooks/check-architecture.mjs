// .claude/hooks/check-architecture.mjs
// PostToolUse hook: checks the changed file after every Edit/Write
import { existsSync } from "node:fs";
import path from "node:path";
import { checkArchitecture, describeViolations, projectDirFrom, readHookInput } from "./architecture-lib.mjs";

const input = await readHookInput();
const projectDir = projectDirFrom(input);
const filePath = input.tool_input?.file_path;

if (!filePath) process.exit(0);

const relative = path.relative(projectDir, path.resolve(projectDir, filePath)).split(path.sep).join("/");
const isSourceFile = relative.startsWith("src/") && /\.(ts|tsx|mts|cts)$/.test(relative);
if (!isSourceFile || !existsSync(path.join(projectDir, relative))) process.exit(0);

const result = checkArchitecture(projectDir, [relative]);

if (result.setupError) {
  // Exit code 1: non-blocking, the notice is meant for the human
  console.error(result.setupError);
  process.exit(1);
}
if (result.modules === 0) {
  console.error(`dependency-cruiser analyzed 0 modules (${relative}). Please check the configuration.`);
  process.exit(1);
}
if (result.violations.length > 0) {
  // Exit code 2 on PostToolUse: stderr goes back to Claude as feedback
  console.error(describeViolations(result.violations, result.comments));
  process.exit(2);
}
process.exit(0);
