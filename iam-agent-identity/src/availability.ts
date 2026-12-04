// src/availability.ts
import type { APIGatewayProxyEventV2WithLambdaAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import type { AgentContext } from './authorizer.js';

// Fictional sample data of a bike rental shop
const STATIONS: Record<string, { city: number; ebike: number; cargo: number }> = {
  hafen: { city: 12, ebike: 4, cargo: 1 },
  altstadt: { city: 7, ebike: 0, cargo: 2 },
};

export const handler = async (
  event: APIGatewayProxyEventV2WithLambdaAuthorizer<AgentContext>,
): Promise<APIGatewayProxyResultV2> => {
  const agent = event.requestContext.authorizer.lambda.agent;
  const station = event.queryStringParameters?.station ?? '';
  const bikes = STATIONS[station];

  // Every request belongs to a specific agent, so it goes into the log.
  console.info(JSON.stringify({ msg: 'availability_requested', agent, station }));

  if (!bikes) {
    return { statusCode: 404, body: JSON.stringify({ error: 'Unknown station' }) };
  }
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ station, bikes }),
  };
};
