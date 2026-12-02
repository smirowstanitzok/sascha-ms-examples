// src/fenced-write.ts
import { ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";

export class StaleFenceError extends Error {
  constructor(fence: number) {
    super(`Fencing token ${fence} is stale, write rejected`);
    this.name = "StaleFenceError";
  }
}

/**
 * Saves the result of a billing run only if no run with a
 * higher fencing token has written already.
 */
export async function saveRunResult(
  db: DynamoDBDocumentClient,
  tableName: string,
  day: string,
  fence: number,
  invoiceCount: number,
): Promise<void> {
  try {
    await db.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { pk: `run#${day}` },
        UpdateExpression: "SET lastFence = :fence, invoiceCount = :count",
        ConditionExpression: "attribute_not_exists(lastFence) OR lastFence <= :fence",
        ExpressionAttributeValues: { ":fence": fence, ":count": invoiceCount },
      }),
    );
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) throw new StaleFenceError(fence);
    throw err;
  }
}
