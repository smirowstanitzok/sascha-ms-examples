// fitness/bundle.fitness.test.ts
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { build, type Metafile } from "esbuild";
import { beforeAll, describe, expect, it } from "vitest";
import { handlerFile, loadConfig } from "./serverless-config.js";

// Size budget per function in bytes (minified bundle). Raise it consciously, never by accident.
const BUDGET_BYTES: Record<string, number> = {
  getFee: 5_000,
  createLoan: 700_000,
  processReturn: 5_000,
};

const config = loadConfig();
const bundles: Record<string, Metafile> = {};

beforeAll(async () => {
  for (const [name, fn] of Object.entries(config.functions)) {
    const result = await build({
      entryPoints: [handlerFile(fn.handler)],
      bundle: true,
      minify: true,
      platform: "node",
      target: "node22",
      format: "esm",
      write: false,
      outdir: "dist",
      metafile: true,
    });
    bundles[name] = result.metafile;
  }
}, 60_000);

function outputBytes(meta: Metafile): number {
  return Object.values(meta.outputs).reduce((sum, out) => sum + out.bytes, 0);
}

describe("Fitness: Lambda bundles", () => {
  it.each(Object.keys(config.functions))("%s stays within its size budget", (name) => {
    const budget = BUDGET_BYTES[name];
    expect(budget, `no budget defined for ${name}`).toBeDefined();
    expect(outputBytes(bundles[name])).toBeLessThanOrEqual(budget);
  });

  it.each(Object.keys(config.functions))("%s does not pull in the old AWS SDK v2", (name) => {
    const inputs = Object.keys(bundles[name].inputs);
    expect(inputs.filter((p) => p.includes("node_modules/aws-sdk/"))).toEqual([]);
  });
});

describe("Fitness: domain layer", () => {
  it("domain code does not import the AWS SDK", () => {
    for (const meta of Object.values(bundles)) {
      for (const [file, input] of Object.entries(meta.inputs)) {
        if (!file.startsWith("src/domain/")) continue;
        const sdkImports = input.imports.filter((i) => i.path.includes("@aws-sdk"));
        expect(sdkImports, `${file} imports the AWS SDK`).toEqual([]);
      }
    }
  });

  it("domain code does not read environment variables", () => {
    for (const file of readdirSync("src/domain")) {
      const source = readFileSync(join("src/domain", file), "utf8");
      expect(source, `${file} uses process.env`).not.toMatch(/process\.env/);
    }
  });
});
