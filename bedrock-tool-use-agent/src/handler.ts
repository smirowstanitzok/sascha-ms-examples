// src/handler.ts
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { runAgent } from "./agent";

const client = new BedrockRuntimeClient({});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const modelId = process.env.MODEL_ID;
  if (!modelId) throw new Error("MODEL_ID is missing");

  let question: unknown;
  try {
    question = JSON.parse(event.body ?? "{}").question;
  } catch {
    return reply(400, { error: "Body is not JSON" });
  }
  if (typeof question !== "string" || question.trim() === "") {
    return reply(400, { error: "Field question is missing" });
  }

  try {
    const result = await runAgent(client, modelId, question.slice(0, 2000));
    return reply(200, result);
  } catch (err) {
    console.error(err);
    return reply(502, { error: "The assistant could not find an answer right now" });
  }
}

function reply(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(body),
  };
}
