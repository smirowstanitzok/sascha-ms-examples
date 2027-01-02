// src/handlers/get-fee.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { isMediaType, lateFeeInCents } from "../domain/fees.js";

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const media = event.queryStringParameters?.media;
  const days = Number(event.queryStringParameters?.days);
  if (!isMediaType(media) || !Number.isInteger(days) || days < 0) {
    return { statusCode: 400, body: JSON.stringify({ error: "media and days are required" }) };
  }
  return {
    statusCode: 200,
    body: JSON.stringify({ media, days, feeCents: lateFeeInCents(media, days) }),
  };
}
