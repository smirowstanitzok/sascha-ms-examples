// src/lifecycle.ts
// Pure logic: no AWS calls, so it is easy to test.

export type LifecycleStatus = 'ACTIVE' | 'LEGACY' | 'UNKNOWN';
export type Severity = 'ok' | 'warn' | 'critical';

export interface ModelInfo {
  usedId: string; // ID as it appears in CloudWatch, e.g. eu.anthropic.claude-...
  foundationModelId?: string; // resolved foundation model ID
  status: LifecycleStatus;
  legacyTime?: Date;
  publicExtendedAccessTime?: Date;
  endOfLifeTime?: Date;
}

export interface Finding extends ModelInfo {
  severity: Severity;
  daysToEol?: number;
  reason: string;
}

const DAY_MS = 86_400_000;
const ORDER: Record<Severity, number> = { critical: 0, warn: 1, ok: 2 };

export function daysUntil(now: Date, target: Date): number {
  return Math.ceil((target.getTime() - now.getTime()) / DAY_MS);
}

export function foundationModelIdFromArn(arn: string): string {
  const marker = 'foundation-model/';
  const index = arn.indexOf(marker);
  if (index === -1) {
    throw new Error(`Not a foundation model ARN: ${arn}`);
  }
  return arn.slice(index + marker.length);
}

export function classify(model: ModelInfo, now: Date, criticalDays = 60): Finding {
  if (model.status === 'UNKNOWN') {
    return {
      ...model,
      severity: 'critical',
      reason: 'model not found – already EOL or not offered in this Region?',
    };
  }
  if (model.status === 'ACTIVE') {
    return { ...model, severity: 'ok', reason: 'active' };
  }
  if (!model.endOfLifeTime) {
    return { ...model, severity: 'warn', reason: 'legacy, EOL date not announced yet' };
  }
  const days = daysUntil(now, model.endOfLifeTime);
  if (days <= 0) {
    return { ...model, severity: 'critical', daysToEol: days, reason: 'EOL date has passed' };
  }
  if (days <= criticalDays) {
    return { ...model, severity: 'critical', daysToEol: days, reason: `EOL in ${days} days` };
  }
  const extended =
    model.publicExtendedAccessTime !== undefined && model.publicExtendedAccessTime <= now;
  return {
    ...model,
    severity: 'warn',
    daysToEol: days,
    reason: extended
      ? `extended access (higher prices possible), EOL in ${days} days`
      : `legacy, EOL in ${days} days`,
  };
}

export function needsAttention(findings: Finding[]): boolean {
  return findings.some((f) => f.severity !== 'ok');
}

function isoDate(date?: Date): string {
  return date ? date.toISOString().slice(0, 10) : '-';
}

export function formatReport(findings: Finding[], now: Date): string {
  const sorted = [...findings].sort(
    (a, b) => ORDER[a.severity] - ORDER[b.severity] || a.usedId.localeCompare(b.usedId),
  );
  const lines = sorted.map((f) => {
    const target = f.foundationModelId && f.foundationModelId !== f.usedId ? ` -> ${f.foundationModelId}` : '';
    return `[${f.severity.toUpperCase()}] ${f.usedId}${target}: ${f.reason} (EOL: ${isoDate(f.endOfLifeTime)})`;
  });
  return [`Bedrock model check from ${isoDate(now)}`, '', ...lines].join('\n');
}
