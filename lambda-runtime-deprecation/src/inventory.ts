// src/inventory.ts
import { LambdaClient, paginateListFunctions } from "@aws-sdk/client-lambda";
import { EC2Client, DescribeRegionsCommand } from "@aws-sdk/client-ec2";
import { classifyRuntime, STATUS_ORDER, type RuntimeStatus } from "./runtime-calendar.js";

export interface FunctionRow {
  region: string;
  functionName: string;
  version: string; // "$LATEST" or version number
  runtime: string; // "image" for container images
  status: RuntimeStatus | "image";
  deprecation?: string;
  blockUpdate?: string;
  lastModified?: string;
}

// All Regions enabled in the account
export async function enabledRegions(): Promise<string[]> {
  const ec2 = new EC2Client({ region: process.env.AWS_REGION ?? "eu-central-1" });
  const res = await ec2.send(new DescribeRegionsCommand({ AllRegions: false }));
  return (res.Regions ?? []).map((r) => r.RegionName!).filter(Boolean).sort();
}

// All functions of a Region, including published versions
export async function scanRegion(region: string, today = new Date(), warnDays = 180): Promise<FunctionRow[]> {
  const client = new LambdaClient({ region });
  const rows: FunctionRow[] = [];

  for await (const page of paginateListFunctions({ client }, { FunctionVersion: "ALL" })) {
    for (const fn of page.Functions ?? []) {
      const base = {
        region,
        functionName: fn.FunctionName ?? "?",
        version: fn.Version ?? "$LATEST",
        lastModified: fn.LastModified,
      };
      if (fn.PackageType === "Image") {
        // Lambda sends no deprecation notices for container images
        rows.push({ ...base, runtime: "image", status: "image" });
        continue;
      }
      const runtime = fn.Runtime ?? "custom";
      const c = classifyRuntime(runtime, today, warnDays);
      rows.push({
        ...base,
        runtime,
        status: c.status,
        deprecation: c.dates?.deprecation,
        blockUpdate: c.dates?.blockUpdate,
      });
    }
  }
  return rows;
}

export function sortRows(rows: FunctionRow[]): FunctionRow[] {
  const rank = (s: FunctionRow["status"]) => (s === "image" ? 99 : STATUS_ORDER.indexOf(s));
  return [...rows].sort(
    (a, b) => rank(a.status) - rank(b.status) || a.runtime.localeCompare(b.runtime) || a.functionName.localeCompare(b.functionName),
  );
}

export function toCsv(rows: FunctionRow[]): string {
  const header = "region,function,version,runtime,status,deprecation,blockUpdate,lastModified";
  const esc = (v?: string) => (v && /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v ?? "");
  const lines = rows.map((r) =>
    [r.region, r.functionName, r.version, r.runtime, r.status, r.deprecation, r.blockUpdate, r.lastModified].map(esc).join(","),
  );
  return [header, ...lines].join("\n");
}

// Short summary: count per status and runtime
export function summarize(rows: FunctionRow[]): string {
  const counts = new Map<string, number>();
  for (const r of rows) {
    if (r.status === "ok") continue;
    const key = `${r.status.padEnd(15)} ${r.runtime}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size === 0) return "All good: no runtime needs action.";
  return [...counts.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, n]) => `${key}  ${n} function(s)/version(s)`)
    .join("\n");
}
