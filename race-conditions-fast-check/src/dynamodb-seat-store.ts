// src/dynamodb-seat-store.ts
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ConflictError, type Seat, type SeatStore } from './seat-store.js';

export class DynamoDbSeatStore implements SeatStore {
  private readonly db: DynamoDBDocumentClient;

  constructor(
    private readonly tableName: string,
    client = new DynamoDBClient({}),
  ) {
    this.db = DynamoDBDocumentClient.from(client);
  }

  async get(seatId: string): Promise<Seat | undefined> {
    // Strongly consistent read so we do not start from a stale version
    const { Item } = await this.db.send(
      new GetCommand({ TableName: this.tableName, Key: { seatId }, ConsistentRead: true }),
    );
    return Item as Seat | undefined;
  }

  async put(seat: Seat): Promise<void> {
    await this.db.send(new PutCommand({ TableName: this.tableName, Item: toItem(seat) }));
  }

  async putIfVersion(seat: Seat, expectedVersion: number): Promise<void> {
    const condition =
      expectedVersion === 0
        ? { ConditionExpression: 'attribute_not_exists(seatId)' }
        : {
            ConditionExpression: '#version = :expected',
            ExpressionAttributeNames: { '#version': 'version' },
            ExpressionAttributeValues: { ':expected': expectedVersion },
          };
    try {
      await this.db.send(
        new PutCommand({ TableName: this.tableName, Item: toItem(seat), ...condition }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) throw new ConflictError(seat.seatId);
      throw error;
    }
  }
}

// Without a holder the attribute is omitted instead of writing undefined
function toItem(seat: Seat): Record<string, unknown> {
  return seat.holder === undefined
    ? { seatId: seat.seatId, version: seat.version }
    : { seatId: seat.seatId, holder: seat.holder, version: seat.version };
}
