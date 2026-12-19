// src/handler.ts
import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.TABLE_NAME ?? '';

export interface Kurs {
  id: string;
  titel: string;
  plaetze: number;
}

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function parseKurs(body: string | undefined): Omit<Kurs, 'id'> | string {
  if (!body) return 'Body is missing';
  let data: unknown;
  try {
    data = JSON.parse(body);
  } catch {
    return 'Body is not valid JSON';
  }
  const { titel, plaetze } = data as Record<string, unknown>;
  if (typeof titel !== 'string' || titel.trim().length === 0) return 'titel is missing';
  if (!Number.isInteger(plaetze) || (plaetze as number) < 1) return 'plaetze must be an integer of 1 or more';
  return { titel: titel.trim(), plaetze: plaetze as number };
}

export const listKurse = async (): Promise<APIGatewayProxyResultV2> => {
  // Scan is fine for a small demo table; use a query on a key in production
  const result = await db.send(new ScanCommand({ TableName: tableName, Limit: 100 }));
  return json(200, { kurse: result.Items ?? [] });
};

export const createKurs = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const parsed = parseKurs(event.body);
  if (typeof parsed === 'string') return json(400, { error: parsed });
  const kurs: Kurs = { id: randomUUID(), ...parsed };
  await db.send(new PutCommand({ TableName: tableName, Item: kurs }));
  return json(201, kurs);
};
