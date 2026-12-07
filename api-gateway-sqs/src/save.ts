// src/save.ts
import { ConditionalCheckFailedException, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import type { Save } from "./worker.js";

const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

// One starting slot per email address. The condition makes the write
// idempotent: if the same message arrives twice, nothing happens.
export function dynamoSave(table: string): Save {
  return async (registration) => {
    try {
      await doc.send(
        new PutCommand({
          TableName: table,
          Item: registration,
          ConditionExpression: "attribute_not_exists(email)",
        }),
      );
      return "new";
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) return "already-exists";
      throw err;
    }
  };
}
