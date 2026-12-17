// scripts/check-agents.ts
import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

// Frontmatter fields documented for Claude Code subagents.
// Unknown fields are silently ignored by Claude Code, so we flag them.
const KNOWN_FIELDS = new Set([
  'name', 'description', 'tools', 'disallowedTools', 'model', 'permissionMode',
  'maxTurns', 'autoCompactWindow', 'skills', 'mcpServers', 'hooks', 'memory',
  'background', 'omitClaudeMd', 'effort', 'isolation', 'color', 'initialPrompt',
  'experimental',
]);
const MODELS = new Set(['sonnet', 'opus', 'haiku', 'fable', 'inherit']);
const BUILTIN_TOOLS = new Set([
  'Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write', 'NotebookEdit',
  'WebFetch', 'WebSearch', 'Agent', 'Skill', 'TodoWrite',
]);
const WRITE_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit']);

export interface Finding {
  file: string;
  level: 'error' | 'warning';
  message: string;
}

export function splitFrontmatter(source: string): { data: Record<string, unknown>; body: string } | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) return null;
  const data = parse(match[1]) as unknown;
  if (data === null || typeof data !== 'object' || Array.isArray(data)) return null;
  return { data: data as Record<string, unknown>, body: match[2] };
}

function toList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') return value.split(',').map((s) => s.trim()).filter(Boolean);
  return [];
}

export function checkAgent(file: string, source: string): Finding[] {
  const findings: Finding[] = [];
  const error = (message: string) => findings.push({ file, level: 'error', message });
  const warn = (message: string) => findings.push({ file, level: 'warning', message });

  const parsed = splitFrontmatter(source);
  if (!parsed) {
    error('No valid YAML frontmatter between two "---" lines');
    return findings;
  }
  const { data, body } = parsed;

  for (const key of Object.keys(data)) {
    if (!KNOWN_FIELDS.has(key)) warn(`Unknown field "${key}" is ignored by Claude Code (typo?)`);
  }

  const name = data.name;
  if (typeof name !== 'string' || name.length === 0) {
    error('Field "name" is missing');
  } else {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) error(`Name "${name}" should use lowercase letters, digits and hyphens only`);
    if (basename(file, '.md') !== name) warn(`File name does not match name "${name}"`);
  }

  const description = data.description;
  if (typeof description !== 'string' || description.trim().length < 40) {
    error('Field "description" is missing or shorter than 40 characters; Claude delegates based on it');
  }

  if (data.model !== undefined) {
    const model = String(data.model);
    if (!MODELS.has(model) && !model.startsWith('claude-')) error(`Unknown model "${model}"`);
  }

  if (data.permissionMode === 'bypassPermissions') {
    error('permissionMode "bypassPermissions" is not allowed in this repository');
  }

  if (data.tools === undefined) {
    warn('No "tools" field: the subagent inherits all available tools');
  }
  const tools = toList(data.tools);
  for (const tool of tools) {
    if (!BUILTIN_TOOLS.has(tool) && !tool.startsWith('mcp__')) warn(`Unknown tool "${tool}"`);
  }

  if (typeof name === 'string' && /review|check/.test(name)) {
    const writers = tools.filter((t) => WRITE_TOOLS.has(t));
    if (writers.length > 0) error(`Reviewing agent "${name}" must not have write tools: ${writers.join(', ')}`);
  }

  if (body.trim().length < 100) warn('System prompt (body) is very short');

  return findings;
}

export async function checkDirectory(dir: string): Promise<Finding[]> {
  const entries = await readdir(dir, { recursive: true });
  const files = entries.filter((f) => f.endsWith('.md')).map((f) => join(dir, f));
  const results: Finding[] = [];
  const names = new Map<string, string>();
  for (const file of files) {
    const source = await readFile(file, 'utf8');
    results.push(...checkAgent(file, source));
    const name = splitFrontmatter(source)?.data.name;
    if (typeof name === 'string') {
      const other = names.get(name);
      if (other) results.push({ file, level: 'error', message: `Name "${name}" is already used in ${other}` });
      names.set(name, file);
    }
  }
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] ?? '.claude/agents';
  const findings = await checkDirectory(dir);
  for (const f of findings) console.log(`${f.level.toUpperCase()} ${f.file}: ${f.message}`);
  const errors = findings.filter((f) => f.level === 'error').length;
  console.log(`${findings.length} finding(s), ${errors} error(s)`);
  process.exitCode = errors > 0 ? 1 : 0;
}
