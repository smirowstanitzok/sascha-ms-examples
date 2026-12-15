// src/adapters/http/extend-loan-handler.ts
// Driving adapter: translates HTTP into a use case call and back
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { buildExtendLoanUseCase } from '../../composition.ts';
import { LoanNotFound } from '../../application/extend-loan.ts';
import { ExtensionRefused } from '../../domain/loan.ts';
import { ConcurrentModification } from '../dynamodb-loan-repository.ts';

// Build once per execution environment, not on every invocation
const useCase = buildExtendLoanUseCase();

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const loanId = event.pathParameters?.loanId;
  // In real life the member ID would come from the verified token (e.g. JWT authorizer)
  const memberId = event.headers['x-member-id'];
  if (!loanId || !memberId) return json(400, { error: 'loanId and x-member-id are required' });

  try {
    const loan = await useCase.execute({ loanId, memberId });
    return json(200, { loanId: loan.loanId, dueDate: loan.dueDate, extensions: loan.extensions });
  } catch (err) {
    if (err instanceof LoanNotFound) return json(404, { error: 'Loan not found' });
    if (err instanceof ExtensionRefused) return json(409, { error: err.reason });
    if (err instanceof ConcurrentModification) return json(409, { error: 'PLEASE_RETRY' });
    console.error(err);
    return json(500, { error: 'Internal error' });
  }
};
