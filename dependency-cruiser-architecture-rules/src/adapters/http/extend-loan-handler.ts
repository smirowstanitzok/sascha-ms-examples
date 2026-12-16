// src/adapters/http/extend-loan-handler.ts
// Driving adapter: Lambda handler behind an HTTP API
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { ExtensionRefused } from '../../domain/loan.ts';
import { LoanNotFound } from '../../application/extend-loan.ts';
import { extendLoanUseCase } from '../../composition.ts';

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const loanId = event.pathParameters?.loanId ?? '';
  const memberId = event.headers['x-member-id'] ?? '';
  try {
    const loan = await extendLoanUseCase.execute({ loanId, memberId });
    return { statusCode: 200, body: JSON.stringify({ dueDate: loan.dueDate }) };
  } catch (err) {
    if (err instanceof LoanNotFound) return { statusCode: 404, body: err.message };
    if (err instanceof ExtensionRefused) return { statusCode: 409, body: err.reason };
    throw err;
  }
}
