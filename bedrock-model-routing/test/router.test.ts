// test/router.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import type { ConverseCommandOutput } from "@aws-sdk/client-bedrock-runtime";
import { routeAndAsk, type ConverseFn } from "../src/router.ts";

const cfg = { models: { light: "light-model", heavy: "heavy-model" }, maxTokens: 256 };

const reply = (text: string, stopReason: ConverseCommandOutput["stopReason"] = "end_turn") =>
  ({
    output: { message: { role: "assistant", content: [{ text }] } },
    stopReason,
    usage: { inputTokens: 10, outputTokens: 5, totalTokens: 15 },
    metrics: { latencyMs: 1 },
    $metadata: {},
  }) as ConverseCommandOutput;

test("a good answer from the small model is returned directly", async () => {
  const calls: string[] = [];
  const converse: ConverseFn = async (input) => {
    calls.push(input.modelId!);
    return reply("Short and to the point.");
  };
  const r = await routeAndAsk({ prompt: "Summarize: the delivery arrived late.", task: "summarize" }, cfg, converse);
  assert.deepEqual(calls, ["light-model"]);
  assert.equal(r.finalTier, "light");
});

test("a truncated answer leads to escalation", async () => {
  const converse: ConverseFn = async (input) =>
    input.modelId === "light-model" ? reply("The answer stops", "max_tokens") : reply("Complete answer.");
  const r = await routeAndAsk({ prompt: "Summarize: the delivery arrived late." }, cfg, converse);
  assert.equal(r.finalTier, "heavy");
  assert.equal(r.attempts[0].outcome, "escalated");
});

test("invalid JSON escalates when JSON is expected", async () => {
  const converse: ConverseFn = async (input) =>
    input.modelId === "light-model" ? reply("Here is the JSON: {broken") : reply('{"city":"Hamburg"}');
  const r = await routeAndAsk({ prompt: "Extract the city.", task: "extract" }, { ...cfg, expectJson: true }, converse);
  assert.equal(r.answer, '{"city":"Hamburg"}');
});

test("throttling on the small model falls back to the large one", async () => {
  const converse: ConverseFn = async (input) => {
    if (input.modelId === "light-model") {
      const err = new Error("Rate exceeded");
      err.name = "ThrottlingException";
      throw err;
    }
    return reply("Answer from the large model.");
  };
  const r = await routeAndAsk({ prompt: "Translate into German: good morning", task: "translate" }, cfg, converse);
  assert.equal(r.finalTier, "heavy");
  assert.equal(r.attempts[0].outcome, "error");
});

test("a validation error is not swallowed", async () => {
  const converse: ConverseFn = async () => {
    const err = new Error("Malformed input");
    err.name = "ValidationException";
    throw err;
  };
  await assert.rejects(() => routeAndAsk({ prompt: "Hello" }, cfg, converse), { name: "ValidationException" });
});
