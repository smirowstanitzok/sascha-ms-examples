// src/check-agent-task.ts
// Checks an agent task. Expects the issue body on stdin, e.g.:
//   gh issue view 142 --json body -q .body | node src/check-agent-task.ts
import { checkTask } from './rules.ts';

const chunks: Buffer[] = [];
for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
const result = checkTask(Buffer.concat(chunks).toString('utf8'));

for (const f of result.findings) {
  const tag = f.level === 'error' ? 'ERROR' : 'HINT ';
  console.log(`${tag} [${f.field}] ${f.message}`);
}
console.log(result.ok ? 'Task is ready for the agent.' : 'Please sharpen the task.');
process.exitCode = result.ok ? 0 : 1;
