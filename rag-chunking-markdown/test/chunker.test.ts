// test/chunker.test.ts
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { chunkMarkdown, estimateTokens, parseBlocks } from "../src/chunker.ts";
import { buildReport } from "../src/report.ts";

const doc = readFileSync(new URL("../docs/returns.md", import.meta.url), "utf-8");

describe("parseBlocks", () => {
  it("detects headings, tables and code blocks", () => {
    const kinds = parseBlocks(doc).map((b) => b.kind);
    assert.ok(kinds.includes("heading"));
    assert.equal(kinds.filter((k) => k === "atomic").length, 2); // table + code
  });
});

describe("chunkMarkdown", () => {
  it("keeps every chunk below the limit, including the heading path", () => {
    for (const max of [50, 80, 120, 400]) {
      const chunks = chunkMarkdown(doc, { source: "docs/returns.md", maxTokens: max, overlapTokens: 10 });
      for (const c of chunks) assert.ok(c.tokens <= max, `${c.tokens} > ${max}`);
    }
  });

  it("prepends the heading path to the text", () => {
    const [first] = chunkMarkdown(doc, { source: "docs/returns.md" });
    assert.deepEqual(first?.headingPath, [
      "Speichenwerk Help Center",
      "Rentals",
      "How long can I keep a bike?",
    ]);
    assert.match(first!.embedText, /^Speichenwerk Help Center > Rentals > How long/);
  });

  it("never mixes two sections in one chunk", () => {
    const chunks = chunkMarkdown(doc, { source: "docs/returns.md", maxTokens: 2000 });
    assert.equal(chunks.length, 5); // five H3 sections with content
  });

  it("repeats the table header when a table is split", () => {
    const chunks = chunkMarkdown(doc, { source: "docs/returns.md", maxTokens: 50, overlapTokens: 10 });
    const tableParts = chunks.filter((c) => c.body.includes("| Plan |"));
    assert.ok(tableParts.length >= 2);
    for (const part of tableParts) assert.ok(part.body.startsWith("| Plan | Price | Deposit |"));
  });

  it("keeps code blocks whole as long as they fit the limit", () => {
    const chunks = chunkMarkdown(doc, { source: "docs/returns.md" });
    const code = chunks.find((c) => c.body.includes("```bash"));
    assert.ok(code?.body.includes("rentals/R-1001\n```"));
  });

  it("overlaps prose with the last sentence of the previous chunk", () => {
    const chunks = chunkMarkdown(doc, { source: "docs/returns.md", maxTokens: 70, overlapTokens: 30 });
    const [a, b] = chunks;
    assert.ok(b!.body.startsWith("An extension is only possible"));
    assert.ok(a!.body.endsWith("reserved the bike."));
  });

  it("creates stable IDs for the same content", () => {
    const one = chunkMarkdown(doc, { source: "docs/returns.md" }).map((c) => c.id);
    const two = chunkMarkdown(doc, { source: "docs/returns.md" }).map((c) => c.id);
    assert.deepEqual(one, two);
    assert.equal(new Set(one).size, one.length);
  });

  it("rejects an overlap that is too large", () => {
    assert.throws(() => chunkMarkdown(doc, { source: "x", maxTokens: 100, overlapTokens: 60 }), /overlapTokens/);
  });
});

describe("buildReport", () => {
  it("reports no chunks above the limit", () => {
    const chunks = chunkMarkdown(doc, { source: "docs/returns.md", maxTokens: 120 });
    const report = buildReport(chunks, 120, 30);
    assert.equal(report.overLimit, 0);
    assert.equal(report.withoutHeading, 0);
    assert.equal(estimateTokens("abcd"), 1);
  });
});
