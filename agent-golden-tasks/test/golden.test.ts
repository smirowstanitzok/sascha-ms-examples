// test/golden.test.ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { goldenTasks } from "../evals/golden-tasks.js";
import { runAgent } from "../src/agent.js";
import { grade } from "../src/graders.js";
import { createRentalState, createToolHandlers } from "../src/rental.js";
import { ReplayModel, type Recording } from "../src/replay.js";

describe("Golden tasks (recording)", () => {
  it.each(goldenTasks.map((t) => [t.id, t] as const))("%s", async (id, task) => {
    const recording: Recording = JSON.parse(await readFile(`fixtures/${id}.json`, "utf8"));
    const state = createRentalState();
    const transcript = await runAgent(new ReplayModel(recording), createToolHandlers(state), task.question);
    const result = grade(task, transcript, state);
    // On failure, Vitest shows exactly the checks that did not pass
    expect(result.checks.filter((c) => !c.passed)).toEqual([]);
  });
});
