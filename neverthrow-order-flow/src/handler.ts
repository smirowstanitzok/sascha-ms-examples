// src/handler.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { randomUUID } from 'node:crypto';
import { toHttpResponse } from './http.ts';
import { placeOrder } from './order-flow.ts';
import { createDynamoRepository } from './repository.ts';

const deps = {
  repo: createDynamoRepository(process.env.TABLE_NAME ?? ''),
  newId: () => randomUUID(),
};

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const result = await placeOrder(deps, event.body);
  return toHttpResponse(result);
}
