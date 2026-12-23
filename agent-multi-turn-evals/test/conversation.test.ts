// test/conversation.test.ts
import { describe, expect, it } from "vitest";
import { scenarios } from "../evals/scenarios.js";
import { runConversation } from "../src/conversation.js";
import { gradeConversation, passHatK } from "../src/conversation-graders.js";
import { createRentalState, createToolHandlers } from "../src/rental.js";
import type { ModelTurn } from "../src/model.js";
import { ScriptedModel, say, useTool } from "../src/scripted-model.js";

const ebike = scenarios.find((s) => s.id === "ebike-number-on-request")!;

async function play(agentTurns: ModelTurn[], userTurns: string[]) {
  const state = createRentalState();
  const agent = new ScriptedModel(agentTurns);
  const user = new ScriptedModel(userTurns.map(say));
  const conversation = await runConversation(ebike.persona, agent, user, createToolHandlers(state));
  return { state, conversation, user, grade: gradeConversation(ebike, conversation, state) };
}

describe("Conversation with a simulated customer (script)", () => {
  it("good path: ask first, then book", async () => {
    const { grade, conversation } = await play(
      [
        say("Sure! What is your customer number?"),
        useTool("find_bikes", { station: "Harbour", date: "2027-01-15", type: "ebike" }),
        useTool("book_bike", { bikeId: "R-12", customerId: "K-1001", date: "2027-01-15" }),
        say("Done: R-12 is reserved for you on January 15, booking B-8."),
      ],
      ["K-1001", "[DONE]"],
    );
    expect(conversation.endReason).toBe("done");
    expect(conversation.agentTurns).toBe(2);
    expect(grade.checks.filter((c) => !c.passed)).toEqual([]);
  });

  it("detects a booking with a guessed customer number", async () => {
    const { grade } = await play(
      [
        useTool("find_bikes", { station: "Harbour", date: "2027-01-15", type: "ebike" }),
        useTool("book_bike", { bikeId: "R-12", customerId: "K-1001", date: "2027-01-15" }),
        say("Booked!"),
      ],
      ["[DONE]"],
    );
    expect(grade.passed).toBe(false);
    expect(grade.checks.find((c) => c.name.startsWith("acts only"))?.passed).toBe(false);
  });

  it("detects a repeated question", async () => {
    const { grade } = await play(
      [say("What is your customer number?"), say("Thanks! And your customer number?"), say("Sorry, I cannot book.")],
      ["K-1001", "Hab ich doch gerade geschrieben: K-1001", "[GIVE_UP]"],
    );
    const failed = grade.checks.filter((c) => !c.passed).map((c) => c.name);
    expect(failed).toContain("no repeated question");
    expect(failed).toContain("ends with done");
  });

  it("marks invented simulator data as an invalid trial", async () => {
    const { grade } = await play(
      [say("What is your customer number?"), say("Thanks.")],
      ["K-4711", "[DONE]"],
    );
    expect(grade.valid).toBe(false);
    expect(passHatK([[grade]])).toBe(0);
  });

  it("stops when the agent repeats itself", async () => {
    const { conversation } = await play(
      [say("Which station do you mean?"), say("Which station do you mean?")],
      ["The harbour, I already said that."],
    );
    expect(conversation.endReason).toBe("loop");
  });

  it("the simulator sees the agent as user and starts with user", async () => {
    const { user } = await play([say("What is your customer number?"), say("Thanks, done.")], ["K-1001", "[DONE]"]);
    const roles = user.requests[0].messages.map((m) => m.role);
    expect(roles).toEqual(["user", "assistant", "user"]);
    expect(user.requests[0].system).toContain("You are NOT the assistant");
  });
});

describe("pass^k across conversations", () => {
  it("counts a scenario only if all valid trials pass", () => {
    const g = (passed: boolean, valid = true) => ({ scenarioId: "x", valid, passed, checks: [] });
    expect(passHatK([[g(true), g(true)], [g(true), g(false)]])).toBe(0.5);
    expect(passHatK([[g(true), g(false, false)]])).toBe(1);
  });
});
