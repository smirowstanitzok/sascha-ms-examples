// src/lib/logger.ts
type Level = "INFO" | "WARN" | "ERROR";

function write(level: Level, message: string, data: Record<string, unknown> = {}): void {
  // One JSON line per entry: CloudWatch Logs Insights can filter the fields directly.
  process.stdout.write(
    `${JSON.stringify({ level, message, ...data, time: new Date().toISOString() })}\n`,
  );
}

export const logger = {
  info: (message: string, data?: Record<string, unknown>) => write("INFO", message, data),
  warn: (message: string, data?: Record<string, unknown>) => write("WARN", message, data),
  error: (message: string, data?: Record<string, unknown>) => write("ERROR", message, data),
};
