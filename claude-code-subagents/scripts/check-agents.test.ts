// scripts/check-agents.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAgent } from './check-agents.ts';

const body = 'You review TypeScript code for AWS Lambda. '.repeat(4);
const agent = (frontmatter: string) => `---\n${frontmatter}\n---\n${body}`;

test('a clean read-only reviewer has no findings', () => {
  const src = agent([
    'name: code-reviewer',
    'description: Reviews changed TypeScript code for AWS Lambda. Use proactively after code changes.',
    'tools: Read, Grep, Glob, Bash',
    'model: sonnet',
  ].join('\n'));
  assert.deepEqual(checkAgent('.claude/agents/code-reviewer.md', src), []);
});

test('a typo in a field name is reported as a warning', () => {
  const src = agent([
    'name: test-writer',
    'description: Writes and fixes unit tests with the Node.js test runner for Lambda handlers.',
    'tools: Read, Edit, Write, Bash',
    'disallowed_tools: WebFetch',
  ].join('\n'));
  const findings = checkAgent('.claude/agents/test-writer.md', src);
  assert.equal(findings.length, 1);
  assert.match(findings[0].message, /Unknown field "disallowed_tools"/);
});

test('a reviewer with write tools is an error', () => {
  const src = agent([
    'name: code-reviewer',
    'description: Reviews changed TypeScript code for AWS Lambda. Use proactively after code changes.',
    'tools: [Read, Edit]',
  ].join('\n'));
  const errors = checkAgent('.claude/agents/code-reviewer.md', src).filter((f) => f.level === 'error');
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /must not have write tools: Edit/);
});

test('missing description and bypassPermissions are errors', () => {
  const src = agent(['name: helper', 'permissionMode: bypassPermissions', 'tools: Read'].join('\n'));
  const messages = checkAgent('.claude/agents/helper.md', src).map((f) => f.message);
  assert.ok(messages.some((m) => /description/.test(m)));
  assert.ok(messages.some((m) => /bypassPermissions/.test(m)));
});

test('a file without frontmatter is rejected', () => {
  const findings = checkAgent('.claude/agents/broken.md', 'Just text');
  assert.equal(findings[0].level, 'error');
  assert.match(findings[0].message, /frontmatter/);
});
