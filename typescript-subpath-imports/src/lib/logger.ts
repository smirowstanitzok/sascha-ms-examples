// src/lib/logger.ts
export function log(message: string, data: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({ level: 'info', message, ...data }));
}
