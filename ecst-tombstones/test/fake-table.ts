// test/fake-table.ts
// In-memory table that evaluates our one condition like DynamoDB does.
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';

export class FakeTable {
  readonly items = new Map<string, Record<string, unknown>>();

  async send(command: unknown): Promise<any> {
    if (command instanceof PutCommand) {
      const item = command.input.Item as Record<string, unknown>;
      const key = item.concertId as string;
      const stored = this.items.get(key);
      const incoming = command.input.ExpressionAttributeValues?.[':v'] as number;
      if (stored && !((stored.version as number) < incoming)) {
        throw new ConditionalCheckFailedException({ message: 'The conditional request failed', $metadata: {} });
      }
      this.items.set(key, item);
      return {};
    }
    if (command instanceof GetCommand) {
      return { Item: this.items.get(command.input.Key!.concertId as string) };
    }
    throw new Error('Command not supported by FakeTable');
  }
}
