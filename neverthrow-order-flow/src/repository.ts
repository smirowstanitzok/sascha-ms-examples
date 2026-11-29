// src/repository.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { Book, BookRepository, Order } from './types.ts';

export function createDynamoRepository(tableName: string): BookRepository {
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  return {
    async findByIsbn(isbn) {
      const res = await db.send(new GetCommand({ TableName: tableName, Key: { pk: `BOOK#${isbn}` } }));
      return res.Item as Book | undefined;
    },
    async saveOrder(order) {
      await db.send(
        new PutCommand({
          TableName: tableName,
          Item: { pk: `ORDER#${order.orderId}`, ...order },
          ConditionExpression: 'attribute_not_exists(pk)',
        }),
      );
    },
  };
}
