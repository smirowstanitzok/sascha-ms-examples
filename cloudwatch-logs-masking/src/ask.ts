// src/ask.ts
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { log, pseudonym, questionFields } from "./logger.ts";

const client = new BedrockRuntimeClient({});
const modelId = process.env.MODEL_ID ?? "eu.amazon.nova-lite-v1:0";

interface AskEvent {
  userId: string;
  question: string;
}

export async function handler(event: AskEvent) {
  const started = Date.now();
  const user = pseudonym(event.userId);

  log("INFO", "question received", { user, ...questionFields(event.question) });

  const response = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: "You are the friendly assistant of a small public library. Answer briefly." }],
      messages: [{ role: "user", content: [{ text: event.question }] }],
      inferenceConfig: { maxTokens: 400 },
    }),
  );

  const answer = response.output?.message?.content?.[0]?.text ?? "";

  log("INFO", "answer sent", {
    user,
    stopReason: response.stopReason,
    inputTokens: response.usage?.inputTokens,
    outputTokens: response.usage?.outputTokens,
    durationMs: Date.now() - started,
  });

  return { answer };
}
