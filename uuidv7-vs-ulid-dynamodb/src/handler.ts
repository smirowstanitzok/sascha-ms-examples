// src/handler.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { loanKey, newLoanId, readerPk, timestampOfUuidV7, uuidV7Bounds } from './ids.js';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME ?? '';
const DAY_MS = 86_400_000;

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const readerId = event.pathParameters?.readerId ?? '';
  if (!/^[a-z0-9-]{1,40}$/.test(readerId)) {
    return json(400, { message: 'readerId is missing or invalid' });
  }

  if (event.requestContext.http.method === 'POST') {
    return createLoan(readerId, event.body);
  }
  return listLoans(readerId, event.queryStringParameters ?? {});
}

async function createLoan(readerId: string, body: string | undefined): Promise<APIGatewayProxyResultV2> {
  let bookTitle: unknown;
  try {
    bookTitle = (JSON.parse(body ?? '{}') as { bookTitle?: unknown }).bookTitle;
  } catch {
    return json(400, { message: 'body is not valid JSON' });
  }
  if (typeof bookTitle !== 'string' || bookTitle.trim() === '' || bookTitle.length > 200) {
    return json(400, { message: 'bookTitle is missing or too long' });
  }

  const loanId = newLoanId();
  await db.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: { ...loanKey(readerId, loanId), loanId, bookTitle: bookTitle.trim() },
      // Guards against the extremely unlikely case of a duplicate ID
      ConditionExpression: 'attribute_not_exists(sk)',
    }),
  );
  const createdAt = new Date(timestampOfUuidV7(loanId)).toISOString();
  return json(201, { loanId, createdAt });
}

async function listLoans(
  readerId: string,
  query: Record<string, string | undefined>,
): Promise<APIGatewayProxyResultV2> {
  const from = parseDay(query.from) ?? new Date(0);
  const toDay = parseDay(query.to);
  // A date without a time means the whole day, so up to 23:59:59.999 UTC
  const to = toDay ? new Date(toDay.getTime() + DAY_MS - 1) : new Date();
  if (from.getTime() > to.getTime()) {
    return json(400, { message: 'from must be before to (format YYYY-MM-DD)' });
  }

  const { lower, upper } = uuidV7Bounds(from, to);
  const result = await db.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'pk = :pk AND sk BETWEEN :lower AND :upper',
      ExpressionAttributeValues: { ':pk': readerPk(readerId), ':lower': `LOAN#${lower}`, ':upper': `LOAN#${upper}` },
      ScanIndexForward: false, // newest loan first
      Limit: 50,
    }),
  );

  const loans = (result.Items ?? []).map((item) => ({
    loanId: item.loanId as string,
    bookTitle: item.bookTitle as string,
    createdAt: new Date(timestampOfUuidV7(item.loanId as string)).toISOString(),
  }));
  return json(200, { loans, more: result.LastEvaluatedKey !== undefined });
}

function parseDay(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return { statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}
