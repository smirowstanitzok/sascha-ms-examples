// app/src/start-rental.ts
import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";

const db = new DynamoDBClient({});

export async function handler(event: { body?: string }) {
  const { bikeId } = JSON.parse(event.body ?? "{}") as { bikeId?: string };
  if (!bikeId) return { statusCode: 400, body: "bikeId is missing" };

  const rentalId = randomUUID();
  await db.send(
    new PutItemCommand({
      TableName: process.env.RENTALS_TABLE,
      Item: {
        rentalId: { S: rentalId },
        bikeId: { S: bikeId },
        startedAt: { S: new Date().toISOString() },
      },
    }),
  );
  return { statusCode: 201, body: JSON.stringify({ rentalId }) };
}
