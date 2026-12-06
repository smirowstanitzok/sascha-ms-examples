// services/bikes/src/handler.ts
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { json, problem, type Bike } from '@radverleih/shared';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.BIKES_TABLE ?? '';

export async function getBike(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const bikeId = event.pathParameters?.bikeId;
  if (!bikeId) {
    return problem(400, 'Missing bikeId');
  }

  const { Item } = await db.send(new GetCommand({ TableName: TABLE, Key: { bikeId } }));
  if (!Item) {
    return problem(404, 'Bike not found', `There is no bike with the ID ${bikeId}.`);
  }

  return json(200, Item as Bike);
}
