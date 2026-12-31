// src/handler.ts
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { RENTAL_TERMS } from "./sources";
import { systemPrompt } from "./prompt";
import { checkAnswer, ModelAnswer } from "./check";

const bedrock = new BedrockRuntimeClient({});
const MODEL_ID = process.env.MODEL_ID!;
const FALLBACK =
  "I can't find a reliable answer to that in our rental terms. Feel free to give us a call.";

async function askModel(question: string, hint?: string): Promise<string> {
  const text = hint ? `${question}\n\nNote on your last answer: ${hint}` : question;
  const res = await bedrock.send(
    new ConverseCommand({
      modelId: MODEL_ID,
      system: [{ text: systemPrompt(RENTAL_TERMS) }],
      messages: [{ role: "user", content: [{ text }] }],
      inferenceConfig: { maxTokens: 600, temperature: 0 },
    }),
  );
  return res.output?.message?.content?.[0]?.text ?? "";
}

// Models like to wrap JSON in Markdown code fences. We strip those first.
function readJson(text: string): ModelAnswer | null {
  const withoutFence = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  try {
    const parsed = ModelAnswer.safeParse(JSON.parse(withoutFence));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function main(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const question = JSON.parse(event.body ?? "{}").question as string | undefined;
  if (!question) {
    return { statusCode: 400, body: JSON.stringify({ error: "question is missing" }) };
  }

  let hint: string | undefined;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const raw = readJson(await askModel(question, hint));
    if (!raw) {
      hint = "The answer was not valid JSON in the required format.";
      continue;
    }
    const result = checkAnswer(raw, RENTAL_TERMS);
    console.log(JSON.stringify({ attempt, status: result.status, problems: result.problems }));

    if (result.status === "cited") {
      return { statusCode: 200, body: JSON.stringify({ answer: raw.answer, citations: raw.citations }) };
    }
    if (result.status === "no-answer") break;
    hint = result.problems.join(" ");
  }

  return { statusCode: 200, body: JSON.stringify({ answer: FALLBACK, citations: [] }) };
}
