# Multi-turn evals: testing chatbots with a simulated user

Example code for the article
[Multi-turn evals: testing chatbots with a simulated user](https://sascha-ms.de/en/multi-turn-evals-simulated-user)
(German version: [Chatbot testen: Multi-Turn-Evals mit simuliertem Nutzer](https://sascha-ms.de/2026/6596-chatbot-testen)).

A second model plays a customer of the fictional bike rental "Spoke" and chats with the booking agent
from [agent-golden-tasks](../agent-golden-tasks) until her goal is reached or she gives up.
Graders then score the whole conversation: the final state, how it ended, whether the agent only acted
with a customer number the customer actually gave, repeated questions, and whether the simulator stuck to its facts
(invalid trials do not count towards pass^k).

## Files

| File | Purpose |
|---|---|
| `src/rental.ts` | fictional rental: fresh in-memory state per trial, tool specs, tool handlers (from agent-golden-tasks) |
| `src/model.ts` | `ModelPort` interface and the Bedrock Converse implementation (from agent-golden-tasks) |
| `src/chat-agent.ts` | one agent reply in an ongoing conversation, tool calls remember their turn |
| `src/simulated-user.ts` | persona card, system prompt for the simulator, role swap with kick-off message |
| `src/conversation.ts` | conversation loop with stop conditions (done, gave_up, max_turns, loop, agent_error) |
| `src/conversation-graders.ts` | conversation grader and `passHatK()` over valid trials |
| `src/scripted-model.ts` | scripted stand-in model for tests without AWS |
| `src/run-conversation-evals.ts` | live run against Bedrock with k trials, writes `conversation-report.md` |
| `evals/scenarios.ts` | four scenarios: number on request, changed mind, someone else's booking, just browsing |
| `test/conversation.test.ts` | tests for the loop, the stop conditions, the role swap and every grader check |

## Run

```bash
npm install
npm run typecheck
npm test
```

Live run (needs AWS credentials and Bedrock access to two models with tool use):

```bash
export AGENT_MODEL_ID=<inference profile for the agent>
export USER_MODEL_ID=<inference profile for the simulator>
npm run evals   # 3 trials per scenario, writes conversation-report.md
```

Tested with Node.js 22, @aws-sdk/client-bedrock-runtime 3.1196, TypeScript 7.1, Vitest 5.1 and tsx 4.23.
