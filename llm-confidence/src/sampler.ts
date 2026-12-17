// src/sampler.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { parseLabel, SYSTEM_PROMPT, type Label } from "./labels.js";

const client = new BedrockRuntimeClient({});
// Take the model ID or inference profile from the Bedrock console.
const MODEL_ID = process.env.MODEL_ID ?? "eu.anthropic.claude-haiku-5-5";

// Asks the model k times independently and collects the labels.
// temperature 1 makes uncertain cases come out differently.
export async function sampleLabels(text: string, k = 5): Promise<(Label | null)[]> {
  const calls = Array.from({ length: k }, async () => {
    const response = await client.send(
      new ConverseCommand({
        modelId: MODEL_ID,
        system: [{ text: SYSTEM_PROMPT }],
        messages: [{ role: "user", content: [{ text }] }],
        inferenceConfig: { maxTokens: 10, temperature: 1 },
      }),
    );
    const raw = response.output?.message?.content?.[0]?.text ?? "";
    return parseLabel(raw);
  });
  return Promise.all(calls);
}
