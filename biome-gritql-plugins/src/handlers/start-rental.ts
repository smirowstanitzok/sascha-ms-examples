// src/handlers/start-rental.ts
import { DynamoDBClient, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { logger } from "../lib/logger.ts";

// Created once per execution environment and reused by warm invocations.
const db = new DynamoDBClient({});

export const handler = async (event: { bikeId: string; customerId: string }) => {
  logger.info("Rental started", { bikeId: event.bikeId });
  await db.send(
    new PutItemCommand({
      TableName: process.env.RENTALS_TABLE,
      Item: { pk: { S: `BIKE#${event.bikeId}` }, customer: { S: event.customerId } },
    }),
  );
  return { statusCode: 201 };
};
