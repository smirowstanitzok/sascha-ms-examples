// services/rentals/src/handler.ts
import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { json, parseRentalRequest, problem, type Bike, type Rental } from '@radverleih/shared';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const BIKES_TABLE = process.env.BIKES_TABLE ?? '';
const RENTALS_TABLE = process.env.RENTALS_TABLE ?? '';

export async function createRental(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
  const parsed = parseRentalRequest(event.body);
  if (!parsed.ok) {
    return problem(400, 'Invalid rental', parsed.error);
  }

  const { Item } = await db.send(new GetCommand({ TableName: BIKES_TABLE, Key: { bikeId: parsed.value.bikeId } }));
  const bike = Item as Bike | undefined;
  if (!bike) {
    return problem(404, 'Bike not found');
  }
  if (!bike.available) {
    return problem(409, 'Bike is currently not available');
  }

  const rental: Rental = {
    ...parsed.value,
    rentalId: randomUUID(),
    createdAt: new Date().toISOString(),
  };

  await db.send(new PutCommand({
    TableName: RENTALS_TABLE,
    Item: rental,
    ConditionExpression: 'attribute_not_exists(rentalId)',
  }));

  return json(201, rental);
}
