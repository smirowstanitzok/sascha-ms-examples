// src/schema-compat.ts
// Compares two JSON Schemas from the consumer's point of view: what must
// existing readers not lose?
export type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
};

export interface Finding {
  path: string;
  level: "breaking" | "warning";
  message: string;
}

export function compareSchemas(oldS: JsonSchema, newS: JsonSchema, path = "$"): Finding[] {
  const findings: Finding[] = [];
  const typeOf = (s: JsonSchema) => JSON.stringify(s.type ?? null);

  if (typeOf(oldS) !== typeOf(newS)) {
    findings.push({
      path,
      level: "breaking",
      message: `Type changed: ${typeOf(oldS)} -> ${typeOf(newS)}`,
    });
    return findings; // Comparing anything below makes no sense anymore.
  }

  if (oldS.enum && newS.enum) {
    const removed = oldS.enum.filter((v) => !newS.enum!.includes(v));
    const added = newS.enum.filter((v) => !oldS.enum!.includes(v));
    if (removed.length > 0) {
      findings.push({ path, level: "breaking", message: `Values removed: ${removed.join(", ")}` });
    }
    if (added.length > 0) {
      // New values break consumers with an exhaustive switch.
      findings.push({ path, level: "warning", message: `New values: ${added.join(", ")}` });
    }
  }

  const oldRequired = new Set(oldS.required ?? []);
  const newRequired = new Set(newS.required ?? []);
  for (const [name, oldProp] of Object.entries(oldS.properties ?? {})) {
    const newProp = newS.properties?.[name];
    const childPath = `${path}.${name}`;
    if (!newProp) {
      findings.push({
        path: childPath,
        level: oldRequired.has(name) ? "breaking" : "warning",
        message: "Field removed",
      });
      continue;
    }
    if (oldRequired.has(name) && !newRequired.has(name)) {
      findings.push({ path: childPath, level: "breaking", message: "Required field became optional" });
    }
    findings.push(...compareSchemas(oldProp, newProp, childPath));
  }

  if (oldS.items && newS.items) {
    findings.push(...compareSchemas(oldS.items, newS.items, `${path}[]`));
  }
  return findings;
}
