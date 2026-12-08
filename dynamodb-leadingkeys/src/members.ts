// src/members.ts
// Members API of the club platform. The tenant comes from the authorizer only, never from the request.
import { randomUUID } from 'node:crypto';
import { PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { createTenantDbFactory, stsAssumeTenantRole } from './tenant-db.ts';
import { memberSk, tenantPk } from './tenant.ts';

const TABLE = process.env.TABLE_NAME ?? '';
const tenantDb = createTenantDbFactory({
  assumeRole: stsAssumeTenantRole(process.env.TENANT_DATA_ROLE_ARN ?? ''),
});

type Event = APIGatewayProxyEventV2WithLambdaAuthorizer<{ tenantId: string }>;

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export async function list(event: Event): Promise<APIGatewayProxyResultV2> {
  const tenantId = event.requestContext.authorizer.lambda.tenantId;
  const db = await tenantDb(tenantId);
  const result = await db.send(
    new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': tenantPk(tenantId), ':prefix': 'MEMBER#' },
    }),
  );
  return json(200, { members: result.Items ?? [] });
}

export async function create(event: Event): Promise<APIGatewayProxyResultV2> {
  const tenantId = event.requestContext.authorizer.lambda.tenantId;
  let name: unknown;
  try {
    name = JSON.parse(event.body ?? '{}').name;
  } catch {
    return json(400, { message: 'Body must be JSON' });
  }
  if (typeof name !== 'string' || name.trim().length === 0 || name.length > 100) {
    return json(400, { message: 'name is required (1 to 100 characters)' });
  }
  const memberId = randomUUID();
  const db = await tenantDb(tenantId);
  await db.send(
    new PutCommand({
      TableName: TABLE,
      Item: { pk: tenantPk(tenantId), sk: memberSk(memberId), name: name.trim(), joinedAt: new Date().toISOString() },
      ConditionExpression: 'attribute_not_exists(pk)',
    }),
  );
  return json(201, { memberId });
}
