// src/handlers/create-loan.ts
import { randomUUID } from "node:crypto";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { isMediaType } from "../domain/fees.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  const input = JSON.parse(event.body ?? "{}") as { media?: unknown; mediaId?: unknown };
  if (!isMediaType(input.media) || typeof input.mediaId !== "string") {
    return { statusCode: 400, body: JSON.stringify({ error: "media and mediaId are required" }) };
  }
  const loanId = randomUUID();
  await db.send(
    new PutCommand({
      TableName: process.env.LOANS_TABLE,
      Item: { loanId, media: input.media, mediaId: input.mediaId, loanedAt: new Date().toISOString() },
    }),
  );
  return { statusCode: 201, body: JSON.stringify({ loanId }) };
}
