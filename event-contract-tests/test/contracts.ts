// test/contracts.ts
// Loads all consumer contracts from the contracts/ folder.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Ajv, type ValidateFunction } from "ajv";
import addFormatsModule from "ajv-formats";

const addFormats = addFormatsModule as unknown as (ajv: Ajv) => Ajv;

export interface ConsumerContract {
  consumer: string;
  validate: ValidateFunction;
  examples: { name: string; event: unknown }[];
}

const CONTRACT_DIR = join(import.meta.dirname, "..", "contracts");

export function loadContracts(eventName = "order-placed"): ConsumerContract[] {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  return readdirSync(CONTRACT_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const dir = join(CONTRACT_DIR, entry.name);
      const schema = JSON.parse(readFileSync(join(dir, `${eventName}.schema.json`), "utf8"));
      const exampleDir = join(dir, "examples");
      const examples = existsSync(exampleDir)
        ? readdirSync(exampleDir)
            .filter((file) => file.endsWith(".json"))
            .map((file) => ({
              name: file,
              event: JSON.parse(readFileSync(join(exampleDir, file), "utf8")),
            }))
        : [];
      return { consumer: entry.name, validate: ajv.compile(schema), examples };
    });
}

export function describeErrors(validate: ValidateFunction): string {
  return (validate.errors ?? [])
    .map((error) => `${error.instancePath || "(root)"} ${error.message}`)
    .join("; ");
}
