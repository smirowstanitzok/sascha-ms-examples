// src/handler.ts
import { BedrockRuntimeClient, ThrottlingException } from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { classify } from "./classify.js";

// Client outside the handler: reused between invocations
const client = new BedrockRuntimeClient({ maxAttempts: 3 });

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const modelId = process.env.MODEL_ID;
  if (!modelId) throw new Error("MODEL_ID is missing");

  let message: unknown;
  try {
    message = JSON.parse(event.body ?? "{}").message;
  } catch {
    return reply(400, { error: "Body is not JSON" });
  }
  if (typeof message !== "string" || message.trim() === "") {
    return reply(400, { error: "Field message is missing" });
  }

  try {
    const classification = await classify(client, modelId, message.slice(0, 4000));
    return reply(200, classification);
  } catch (err) {
    if (err instanceof ThrottlingException) {
      return reply(503, { error: "Too many requests right now, please try again later" });
    }
    throw err;
  }
}

function reply(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}
