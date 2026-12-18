// scripts/review-gate.ts
// Turns Claude's structured review result into a pass/fail check.
import { appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export type Severity = 'critical' | 'major' | 'minor';
export type GateMode = 'warn' | 'enforce';

export interface Finding {
  severity: Severity;
  file: string;
  line?: number;
  title: string;
}

export interface ReviewResult {
  verdict: 'pass' | 'block';
  summary: string;
  findings: Finding[];
}

export interface GateDecision {
  ok: boolean;
  reason: string;
  counts: Record<Severity, number>;
}

const SEVERITIES: readonly Severity[] = ['critical', 'major', 'minor'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseFinding(value: unknown, index: number): Finding {
  if (!isRecord(value)) throw new Error(`Finding ${index} is not an object`);
  const { severity, file, line, title } = value;
  if (typeof severity !== 'string' || !SEVERITIES.includes(severity as Severity)) {
    throw new Error(`Finding ${index} has an unknown severity`);
  }
  if (typeof file !== 'string' || file === '') throw new Error(`Finding ${index} has no file`);
  if (typeof title !== 'string' || title === '') throw new Error(`Finding ${index} has no title`);
  if (line !== undefined && (!Number.isInteger(line) || (line as number) < 1)) {
    throw new Error(`Finding ${index} has an invalid line`);
  }
  return { severity: severity as Severity, file, title, ...(line === undefined ? {} : { line: line as number }) };
}

// Empty output means: the action skipped the run (e.g. a fork PR) or was cancelled.
export function parseReview(raw: string | undefined): ReviewResult | null {
  if (raw === undefined || raw.trim() === '' || raw.trim() === '{}') return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('Review result is not valid JSON');
  }
  if (!isRecord(data)) throw new Error('Review result is not an object');
  const { verdict, summary, findings } = data;
  if (verdict !== 'pass' && verdict !== 'block') throw new Error('Unknown verdict');
  if (typeof summary !== 'string') throw new Error('Summary is missing');
  if (!Array.isArray(findings)) throw new Error('Findings are missing');
  return { verdict, summary, findings: findings.map(parseFinding) };
}

export function decide(review: ReviewResult | null, mode: GateMode): GateDecision {
  const counts: Record<Severity, number> = { critical: 0, major: 0, minor: 0 };
  if (review === null) {
    return {
      ok: mode === 'warn',
      reason: 'No review result: the run was skipped or cancelled',
      counts,
    };
  }
  for (const finding of review.findings) counts[finding.severity] += 1;
  const blocking = counts.critical > 0 || review.verdict === 'block';
  if (!blocking) return { ok: true, reason: 'No blocking findings', counts };
  return {
    ok: mode === 'warn',
    reason: mode === 'warn' ? 'Blocking findings (warn mode: not failing the check)' : 'Blocking findings',
    counts,
  };
}

export function toMarkdown(review: ReviewResult | null, decision: GateDecision): string {
  const icon = decision.ok ? '✅' : '❌';
  const lines = [
    `## ${icon} AI review: ${decision.reason}`,
    '',
    `Critical: ${decision.counts.critical} · Major: ${decision.counts.major} · Minor: ${decision.counts.minor}`,
  ];
  if (review !== null) {
    lines.push('', review.summary);
    for (const f of review.findings) {
      const where = f.line === undefined ? f.file : `${f.file}:${f.line}`;
      lines.push(`- **${f.severity}** \`${where}\`: ${f.title}`);
    }
  }
  lines.push('', '_The AI review is a hint, not a replacement for a human review._');
  return lines.join('\n');
}

function main(): void {
  const mode: GateMode = process.env.REVIEW_GATE_MODE === 'enforce' ? 'enforce' : 'warn';
  let review: ReviewResult | null;
  try {
    review = parseReview(process.env.REVIEW_RESULT);
  } catch (error) {
    console.error(`::error::${(error as Error).message}`);
    process.exitCode = mode === 'enforce' ? 1 : 0;
    return;
  }
  const decision = decide(review, mode);
  const markdown = toMarkdown(review, decision);
  console.log(markdown);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
  if (!decision.ok) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
