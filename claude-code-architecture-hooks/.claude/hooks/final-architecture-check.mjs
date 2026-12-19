// .claude/hooks/final-architecture-check.mjs
// Stop hook: checks the whole project before Claude declares the work done
import { checkArchitecture, describeViolations, projectDirFrom, readHookInput } from "./architecture-lib.mjs";

const input = await readHookInput();
const projectDir = projectDirFrom(input);
const result = checkArchitecture(projectDir, ["src"]);

if (result.setupError || result.modules === 0) {
  const message = result.setupError ?? "dependency-cruiser analyzed 0 modules. Please check the configuration.";
  console.log(JSON.stringify({ systemMessage: `Architecture check skipped: ${message}` }));
  process.exit(0);
}
if (result.violations.length === 0) process.exit(0);

const message = describeViolations(result.violations, result.comments);

if (input.stop_hook_active) {
  // Second attempt: do not block again, inform the human instead
  console.log(JSON.stringify({ systemMessage: `Warning: architecture rules are still violated.\n${message}` }));
  process.exit(0);
}

console.log(JSON.stringify({ decision: "block", reason: message }));
process.exit(0);
