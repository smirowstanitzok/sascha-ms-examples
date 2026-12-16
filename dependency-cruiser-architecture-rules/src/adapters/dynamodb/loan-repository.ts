// src/adapters/dynamodb/loan-repository.ts
// Driven adapter: implements LoanRepository with DynamoDB
import { GetCommand, PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Loan } from '../../domain/loan.ts';
import type { LoanRepository } from '../../application/ports.ts';

export class DynamoDbLoanRepository implements LoanRepository {
  constructor(
    private readonly db: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async findById(loanId: string): Promise<Loan | undefined> {
    const res = await this.db.send(new GetCommand({ TableName: this.tableName, Key: { pk: `LOAN#${loanId}` } }));
    if (!res.Item) return undefined;
    const { loanId: id, memberId, dueDate, extensions, reservedByOthers } = res.Item;
    return { loanId: id, memberId, dueDate, extensions, reservedByOthers: reservedByOthers ?? false };
  }

  async save(loan: Loan, expectedExtensions: number): Promise<void> {
    await this.db.send(
      new PutCommand({
        TableName: this.tableName,
        Item: { pk: `LOAN#${loan.loanId}`, ...loan },
        ConditionExpression: 'extensions = :expected',
        ExpressionAttributeValues: { ':expected': expectedExtensions },
      }),
    );
  }
}
