// scripts/schema-check.ts
// Compares the current Zod schema with the committed snapshot.
// Usage: npx tsx scripts/schema-check.ts [--update]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { CURRENT_VERSION, OrderPlacedEnvelope } from "../src/order-placed.js";
import { compareSchemas, type JsonSchema } from "../src/schema-compat.js";

const file = `schemas/order-placed.v${CURRENT_VERSION}.json`;
const current = z.toJSONSchema(OrderPlacedEnvelope, { target: "draft-04" }) as JsonSchema;

if (process.argv.includes("--update") || !existsSync(file)) {
  writeFileSync(file, JSON.stringify(current, null, 2) + "\n");
  console.log(`Schema saved: ${file}`);
  process.exit(0);
}

const committed = JSON.parse(readFileSync(file, "utf8"));
const findings = compareSchemas(committed, current);
for (const f of findings) {
  console.log(`${f.level === "breaking" ? "BREAKING" : "Note    "}  ${f.path}: ${f.message}`);
}
const breaking = findings.filter((f) => f.level === "breaking").length;
if (breaking > 0) {
  console.error(
    `\n${breaking} breaking change(s). Either change compatibly or ` +
      `bump CURRENT_VERSION and add a new schema.`,
  );
  process.exit(1);
}
console.log(findings.length === 0 ? "Schema unchanged." : "Compatible changes only.");
