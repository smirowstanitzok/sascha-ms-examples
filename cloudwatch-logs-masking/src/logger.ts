// src/logger.ts
import { createHash } from "node:crypto";

export type Level = "DEBUG" | "INFO" | "WARN" | "ERROR";

/** Pseudonymizes an ID so log lines can be correlated without storing the ID. */
export function pseudonym(value: string, salt = process.env.LOG_SALT ?? "library"): string {
  return createHash("sha256").update(`${salt}:${value}`).digest("hex").slice(0, 16);
}

/**
 * Builds the fields for a question. The text itself is only included when
 * LOG_PROMPTS is "true" – for example briefly in a test stage.
 */
export function questionFields(question: string, logPrompts = process.env.LOG_PROMPTS === "true") {
  return {
    questionLength: question.length,
    ...(logPrompts ? { question } : {}),
  };
}

export function log(level: Level, message: string, fields: Record<string, unknown> = {}): string {
  const line = JSON.stringify({ level, message, timestamp: new Date().toISOString(), ...fields });
  console.log(line);
  return line;
}
