// src/assert-never.ts
// Only reached when a case is missing in the switch. The compiler reports that
// at build time, the throw adds protection at runtime.
export function assertNever(value: never, message = "Unknown case"): never {
  throw new Error(`${message}: ${JSON.stringify(value)}`);
}
