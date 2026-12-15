// src/adapters/dynamodb-loan-repository.ts
// Driven adapter: fulfils LoanRepository with DynamoDB
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { GetCommand, PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Loan } from '../domain/loan.ts';
import type { LoanRepository } from '../application/ports.ts';

export class ConcurrentModification extends Error {
  constructor(loanId: string) {
    super(`Loan ${loanId} was changed concurrently`);
    this.name = 'ConcurrentModification';
  }
}

export class DynamoDbLoanRepository implements LoanRepository {
  constructor(
    private readonly db: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async findById(loanId: string): Promise<Loan | undefined> {
    const res = await this.db.send(
      new GetCommand({ TableName: this.tableName, Key: { pk: `LOAN#${loanId}` } }),
    );
    if (!res.Item) return undefined;
    // Translation: database format -> domain object
    return {
      loanId: res.Item.loanId,
      memberId: res.Item.memberId,
      bookTitle: res.Item.bookTitle,
      dueDate: res.Item.dueDate,
      extensions: res.Item.extensions,
      reservedByOthers: res.Item.reservedByOthers ?? false,
    };
  }

  async save(loan: Loan, expectedExtensions: number): Promise<void> {
    try {
      await this.db.send(
        new PutCommand({
          TableName: this.tableName,
          Item: { pk: `LOAN#${loan.loanId}`, ...loan },
          ConditionExpression: 'extensions = :expected',
          ExpressionAttributeValues: { ':expected': expectedExtensions },
        }),
      );
    } catch (err) {
      if (err instanceof ConditionalCheckFailedException) {
        throw new ConcurrentModification(loan.loanId);
      }
      throw err;
    }
  }
}
