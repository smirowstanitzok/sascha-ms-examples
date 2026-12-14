// scripts/classify.ts
export type Mode = 'Auto' | 'FunctionUpdate' | 'Manual';

export interface FunctionInfo {
  name: string;
  packageType: 'Zip' | 'Image';
  mode?: Mode;
  lastModified: string; // ISO date from LastModified
}

export interface Finding {
  name: string;
  level: 'ok' | 'notice' | 'warning';
  text: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function assess(f: FunctionInfo, maxDays: number, now = new Date()): Finding {
  if (f.packageType === 'Image') {
    return { name: f.name, level: 'notice', text: 'Container image: rebuild from the base image and redeploy regularly' };
  }
  const ageDays = Math.floor((now.getTime() - new Date(f.lastModified).getTime()) / DAY_MS);
  switch (f.mode) {
    case 'Manual':
      return { name: f.name, level: 'warning', text: `Runtime version pinned – end the rollback (unchanged for ${ageDays} days)` };
    case 'FunctionUpdate':
      return ageDays > maxDays
        ? { name: f.name, level: 'warning', text: `FunctionUpdate, but no deployment for ${ageDays} days – no security updates` }
        : { name: f.name, level: 'ok', text: `FunctionUpdate, last deployment ${ageDays} days ago` };
    default:
      return { name: f.name, level: 'ok', text: 'Auto: Lambda applies runtime updates itself' };
  }
}
