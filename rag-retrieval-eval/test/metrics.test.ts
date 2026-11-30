// test/metrics.test.ts
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { recallAtK, reciprocalRank } from "../src/metrics.js";
import type { Hit } from "../src/types.js";

const hit = (id: string, text: string): Hit => ({ chunk: { id, docId: "d", text }, score: 1 });

const hits = [
  hit("a", "Opening hours of the workshop"),
  hit("b", "The monthly pass costs 12 euros."),
  hit("c", "E-bikes: only the first 15 minutes"),
];

describe("recallAtK", () => {
  it("counts found passages proportionally", () => {
    assert.equal(recallAtK(hits, ["12 euros", "15 minutes"], 3), 1);
    assert.equal(recallAtK(hits, ["12 euros", "15 minutes"], 2), 0.5);
  });

  it("ignores case and whitespace", () => {
    assert.equal(recallAtK(hits, ["the  MONTHLY pass"], 3), 1);
  });

  it("throws for questions without evidence", () => {
    assert.throws(() => recallAtK(hits, [], 3), /without evidence/);
  });
});

describe("reciprocalRank", () => {
  it("returns 1/rank of the first hit", () => {
    assert.equal(reciprocalRank(hits, ["12 euros"]), 0.5);
    assert.equal(reciprocalRank(hits, ["15 minutes", "12 euros"]), 0.5);
  });

  it("returns 0 if nothing matches", () => {
    assert.equal(reciprocalRank(hits, ["helmet rule"]), 0);
  });
});
