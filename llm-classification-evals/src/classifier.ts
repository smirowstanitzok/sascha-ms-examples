// src/classifier.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { isLabel, type Prediction } from "./labels.js";

export type Classifier = (text: string) => Promise<Prediction>;

export const SYSTEM_PROMPT = `You sort support emails of the bike rental "Radwerk" into exactly one category.
Categories:
- booking: create, change or cancel a reservation, pick-up times, availability
- damage: defect, accident, breakdown, theft or loss of a rental bike
- billing: prices, payment, deposit, invoice, refund
- other: everything else, for example praise, questions about tours or opening hours
Answer only with the name of the category in lowercase.`;

// Turns the model answer into a label, or "invalid" if nothing matches.
export function parseLabel(raw: string): Prediction {
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z]/g, "");
  return isLabel(cleaned) ? cleaned : "invalid";
}

export function bedrockClassifier(
  modelId = process.env.MODEL_ID ?? "eu.anthropic.claude-haiku-5-5",
  client = new BedrockRuntimeClient({}),
): Classifier {
  return async (text) => {
    const response = await client.send(
      new ConverseCommand({
        modelId,
        system: [{ text: SYSTEM_PROMPT }],
        messages: [{ role: "user", content: [{ text }] }],
        // Short answer, as little randomness as possible
        inferenceConfig: { maxTokens: 10, temperature: 0 },
      }),
    );
    const answer = response.output?.message?.content?.[0]?.text ?? "";
    return parseLabel(answer);
  };
}

// Simple keyword classifier: it serves as a baseline
// and lets the eval run without AWS access.
export const keywordClassifier: Classifier = async (text) => {
  const t = text.toLowerCase();
  if (/(broken|flat|accident|stolen|defect|brake|chain)/.test(t)) return "damage";
  if (/(invoice|deposit|payment|paid|refund|price)/.test(t)) return "billing";
  if (/(reserv|booking|book|cancel|pick up|availab)/.test(t)) return "booking";
  return "other";
};
