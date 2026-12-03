// src/runtime-calendar.ts
// Dates from the AWS Lambda Developer Guide (as of December 2026).
// Check against the docs before planning – AWS may move dates.

export interface RuntimeDates {
  deprecation: string; // no more security updates from here
  blockCreate: string; // no new functions from here
  blockUpdate: string; // no code or configuration updates from here
}

const AL2_2027: RuntimeDates = { deprecation: "2027-06-30", blockCreate: "2027-07-29", blockUpdate: "2027-08-31" };
const AL2023_2029: RuntimeDates = { deprecation: "2029-06-30", blockCreate: "2029-07-31", blockUpdate: "2029-08-31" };
const late = (deprecation: string): RuntimeDates => ({ deprecation, blockCreate: "2027-07-29", blockUpdate: "2027-08-31" });

export const RUNTIME_CALENDAR: Record<string, RuntimeDates> = {
  "nodejs26.x": { deprecation: "2029-04-30", blockCreate: "2029-06-01", blockUpdate: "2029-07-01" },
  "nodejs24.x": { deprecation: "2028-04-30", blockCreate: "2028-06-01", blockUpdate: "2028-07-01" },
  "nodejs22.x": late("2027-05-30"),
  "nodejs20.x": late("2026-04-30"),
  "nodejs18.x": late("2025-09-01"),
  "python3.15": AL2023_2029,
  "python3.14": AL2023_2029,
  "python3.13": AL2023_2029,
  "python3.12": { deprecation: "2028-10-31", blockCreate: "2028-11-30", blockUpdate: "2029-01-10" },
  "python3.11": AL2_2027,
  "python3.10": late("2026-10-31"),
  "python3.9": late("2025-12-15"),
  java25: AL2023_2029,
  java21: AL2023_2029,
  "java17.al2023": AL2023_2029,
  "java11.al2023": AL2023_2029,
  "java8.al2023": AL2023_2029,
  java17: AL2_2027,
  java11: AL2_2027,
  "java8.al2": AL2_2027,
  dotnet10: { deprecation: "2028-11-14", blockCreate: "2028-12-14", blockUpdate: "2029-01-15" },
  dotnet8: late("2026-11-10"),
  "ruby4.0": { deprecation: "2029-03-31", blockCreate: "2029-04-30", blockUpdate: "2029-05-31" },
  "ruby3.4": { deprecation: "2028-03-31", blockCreate: "2028-04-30", blockUpdate: "2028-05-31" },
  "ruby3.3": late("2027-03-31"),
  "ruby3.2": late("2026-03-31"),
  "provided.al2023": AL2023_2029,
  "provided.al2": late("2026-07-31"),
};

export type RuntimeStatus =
  | "ok"             // more than warnDays until deprecation
  | "soon"           // deprecation within warnDays
  | "deprecated"     // no more security updates
  | "create-blocked" // no new functions anymore
  | "update-blocked" // no deployments anymore
  | "unknown";       // not in the calendar: very old or very new

export interface Classification {
  status: RuntimeStatus;
  daysToDeprecation?: number;
  dates?: RuntimeDates;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: Date, isoDate: string) =>
  Math.ceil((Date.parse(`${isoDate}T00:00:00Z`) - from.getTime()) / DAY_MS);

export function classifyRuntime(runtime: string, today: Date = new Date(), warnDays = 180): Classification {
  const dates = RUNTIME_CALENDAR[runtime];
  if (!dates) return { status: "unknown" };

  const daysToDeprecation = daysBetween(today, dates.deprecation);
  let status: RuntimeStatus = "ok";
  if (daysBetween(today, dates.blockUpdate) <= 0) status = "update-blocked";
  else if (daysBetween(today, dates.blockCreate) <= 0) status = "create-blocked";
  else if (daysToDeprecation <= 0) status = "deprecated";
  else if (daysToDeprecation <= warnDays) status = "soon";

  return { status, daysToDeprecation, dates };
}

// Order for reports: most urgent first
export const STATUS_ORDER: RuntimeStatus[] = ["update-blocked", "create-blocked", "deprecated", "unknown", "soon", "ok"];
