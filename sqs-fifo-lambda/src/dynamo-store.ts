// src/dynamo-store.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { BikeStatus, BikeStatusStore } from './bike-status.ts';

export function createDynamoStore(tableName: string): BikeStatusStore {
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}));

  return {
    async get(bikeId) {
      const res = await doc.send(
        new GetCommand({ TableName: tableName, Key: { bikeId }, ConsistentRead: true }),
      );
      return res.Item as BikeStatus | undefined;
    },

    async save(status, expectedPrevSeq) {
      await doc.send(
        new PutCommand({
          TableName: tableName,
          Item: status,
          // Protects against concurrent writers with a stale state
          ConditionExpression:
            expectedPrevSeq === 0
              ? 'attribute_not_exists(bikeId)'
              : 'lastSeq = :prev',
          ExpressionAttributeValues:
            expectedPrevSeq === 0 ? undefined : { ':prev': expectedPrevSeq },
        }),
      );
    },
  };
}
