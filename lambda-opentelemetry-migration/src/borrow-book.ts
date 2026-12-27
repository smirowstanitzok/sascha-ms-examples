// src/borrow-book.ts
import { DynamoDBClient, ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { markAsAnnotations, withSpan } from './tracing.js';

// No captureAWSv3Client anymore: the layer instruments the AWS SDK on its own.
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const LOANS_TABLE = process.env.LOANS_TABLE ?? 'library-loans';
const MEMBER_API_URL = process.env.MEMBER_API_URL ?? 'https://members.example.org';

export interface BorrowRequest {
  memberId: string;
  bookId: string;
}

export class BadRequestError extends Error {}

export function parseRequest(body: string | undefined): BorrowRequest {
  if (!body) throw new BadRequestError('Request body is missing');
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    throw new BadRequestError('Request body is not valid JSON');
  }
  const { memberId, bookId } = (data ?? {}) as Record<string, unknown>;
  if (typeof memberId !== 'string' || typeof bookId !== 'string' || !memberId || !bookId) {
    throw new BadRequestError('memberId and bookId are required');
  }
  return { memberId, bookId };
}

export async function fetchMemberStatus(memberId: string): Promise<'active' | 'blocked'> {
  // fetch() runs on undici: only traced if "undici" is in OTEL_NODE_ENABLED_INSTRUMENTATIONS
  const res = await fetch(`${MEMBER_API_URL}/members/${encodeURIComponent(memberId)}`, {
    signal: AbortSignal.timeout(2000),
  });
  if (!res.ok) throw new Error(`Member API answered with ${res.status}`);
  const { status } = (await res.json()) as { status: 'active' | 'blocked' };
  return status;
}

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  let request: BorrowRequest;
  try {
    request = parseRequest(event.body);
  } catch (err) {
    if (err instanceof BadRequestError) return json(400, { message: err.message });
    throw err;
  }

  return withSpan(
    'borrow-book',
    async (span) => {
      markAsAnnotations(span, ['book_id', 'loan_result']);

      const status = await withSpan('check-member', () => fetchMemberStatus(request.memberId));
      if (status === 'blocked') {
        span.setAttribute('loan_result', 'member_blocked');
        return json(403, { message: 'Member account is blocked' });
      }

      try {
        await ddb.send(
          new PutCommand({
            TableName: LOANS_TABLE,
            Item: { bookId: request.bookId, memberId: request.memberId, borrowedAt: new Date().toISOString() },
            ConditionExpression: 'attribute_not_exists(bookId)',
          }),
        );
      } catch (err) {
        if (err instanceof ConditionalCheckFailedException) {
          span.setAttribute('loan_result', 'already_borrowed');
          return json(409, { message: 'Book is already borrowed' });
        }
        throw err;
      }

      span.setAttribute('loan_result', 'borrowed');
      return json(201, { bookId: request.bookId, memberId: request.memberId });
    },
    // book_id is an annotation (searchable), member_id stays metadata
    { book_id: request.bookId, member_id: request.memberId },
  );
};
