// test/evaluate.test.ts
import assert from "node:assert/strict";
import { it } from "node:test";
import { chunkCorpus } from "../src/chunker.js";
import { corpus } from "../src/corpus.js";
import { evaluate } from "../src/evaluate.js";
import { goldenSet } from "../src/golden-set.js";
import { Bm25Retriever } from "../src/retriever.js";

it("every evidence appears verbatim in the corpus", () => {
  const all = corpus.map((d) => d.markdown.replace(/\s+/g, " ").toLowerCase()).join(" ");
  for (const q of goldenSet) {
    for (const e of q.evidence) {
      assert.ok(all.includes(e.toLowerCase()), `${q.id}: "${e}" is missing from the corpus`);
    }
  }
});

it("the baseline does not drop below the known level", async () => {
  const report = await evaluate("baseline", new Bm25Retriever(chunkCorpus(corpus, 300)), goldenSet, 3);
  assert.ok(report.recallAtK >= 0.78, `Recall@3 dropped to ${report.recallAtK.toFixed(2)}`);
});
