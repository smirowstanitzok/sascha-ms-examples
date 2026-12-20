// src/classify.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
  type ConverseCommandOutput,
} from "@aws-sdk/client-bedrock-runtime";
import { z } from "zod";

export const CATEGORIES = ["repair", "billing", "booking", "other"] as const;

// The contract: this is what the model's answer must look like
export const ClassificationSchema = z.object({
  category: z.enum(CATEGORIES),
  urgent: z.boolean(),
  summary: z.string().min(1).max(200),
});
export type Classification = z.infer<typeof ClassificationSchema>;

export const FALLBACK: Classification = {
  category: "other",
  urgent: false,
  summary: "Automatic classification not possible",
};

export const SYSTEM_PROMPT = [
  "You classify support messages for a bike rental shop.",
  `Allowed categories: ${CATEGORIES.join(", ")}.`,
  "urgent is true if someone is out on the road with a broken bike right now.",
  'Answer with JSON only: {"category": "...", "urgent": true|false, "summary": "..."}',
].join("\n");

// Pure function: text in, validated result out – testable without AWS
export function parseAnswer(text: string): Classification {
  const withoutFence = text.replace(/```(?:json)?/g, "").trim();
  const start = withoutFence.indexOf("{");
  const end = withoutFence.lastIndexOf("}");
  if (start === -1 || end <= start) return FALLBACK;
  try {
    const raw: unknown = JSON.parse(withoutFence.slice(start, end + 1));
    const result = ClassificationSchema.safeParse(raw);
    return result.success ? result.data : FALLBACK;
  } catch {
    return FALLBACK;
  }
}

export function textFromOutput(out: ConverseCommandOutput): string {
  const parts = out.output?.message?.content ?? [];
  return parts.map((p) => p.text ?? "").join("");
}

export async function classify(
  client: BedrockRuntimeClient,
  modelId: string,
  message: string,
): Promise<Classification> {
  const out = await client.send(
    new ConverseCommand({
      modelId,
      system: [{ text: SYSTEM_PROMPT }],
      messages: [{ role: "user", content: [{ text: message }] }],
      inferenceConfig: { maxTokens: 300, temperature: 0 },
    }),
  );
  if (out.stopReason === "max_tokens") return FALLBACK;
  return parseAnswer(textFromOutput(out));
}
