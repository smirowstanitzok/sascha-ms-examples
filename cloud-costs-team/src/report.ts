// src/report.ts
// Pure functions: compare two weeks of costs per service and format them as text.

export interface ServiceCost {
  service: string;
  amount: number;
}

export interface CostChange {
  service: string;
  previous: number;
  current: number;
  delta: number;
  deltaPercent: number | null; // null if the service cost nothing in the previous week
}

const UNTAGGED = '(untagged)';

// Cost Explorer returns tag groups as "service$value" – an empty value means: resource without tag.
export function parseTagKey(key: string): string {
  const value = key.split('$')[1] ?? '';
  return value === '' ? UNTAGGED : value;
}

export function compareWeeks(previous: ServiceCost[], current: ServiceCost[]): CostChange[] {
  const services = new Set([...previous, ...current].map((c) => c.service));
  const sum = (list: ServiceCost[], service: string) =>
    list.filter((c) => c.service === service).reduce((acc, c) => acc + c.amount, 0);

  return [...services]
    .map((service) => {
      const before = sum(previous, service);
      const now = sum(current, service);
      return {
        service,
        previous: before,
        current: now,
        delta: now - before,
        deltaPercent: before > 0 ? ((now - before) / before) * 100 : null,
      };
    })
    .sort((a, b) => b.current - a.current);
}

const usd = (value: number) => `${value.toFixed(2)} USD`;

// A change only counts as notable above a minimum amount – otherwise every cent of noise gets reported.
export function isNotable(change: CostChange, minDelta = 5, minPercent = 25): boolean {
  if (Math.abs(change.delta) < minDelta) return false;
  return change.deltaPercent === null || Math.abs(change.deltaPercent) >= minPercent;
}

export function formatReport(team: string, changes: CostChange[]): string {
  const total = changes.reduce((acc, c) => acc + c.current, 0);
  const totalBefore = changes.reduce((acc, c) => acc + c.previous, 0);
  const lines = [
    `Cost check for team ${team}: ${usd(total)} in the last 7 days (previous week: ${usd(totalBefore)})`,
    '',
    ...changes.map((c) => {
      const trend =
        c.deltaPercent === null ? 'new' : `${c.deltaPercent >= 0 ? '+' : ''}${c.deltaPercent.toFixed(0)} %`;
      const flag = isNotable(c) ? '  <- look into this' : '';
      return `- ${c.service}: ${usd(c.current)} (${trend})${flag}`;
    }),
  ];
  const untagged = changes.find((c) => c.service === UNTAGGED);
  if (untagged && untagged.current > 0) {
    lines.push('', `Note: ${usd(untagged.current)} is not assigned to any service. Is the "service" tag missing somewhere?`);
  }
  return lines.join('\n');
}
