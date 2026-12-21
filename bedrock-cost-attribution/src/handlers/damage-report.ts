// src/handlers/damage-report.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { askModel } from '../bedrock-client';

const SYSTEM = 'You summarize damage reports for the workshop of a bike rental. ' +
  'Answer with three short bullet points: component, probable cause, urgency.';

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const body = JSON.parse(event.body ?? '{}') as { bikeId?: string; notes?: string };
  if (!body.bikeId || !body.notes) {
    return { statusCode: 400, body: JSON.stringify({ error: 'bikeId and notes are required' }) };
  }

  const answer = await askModel(
    {
      feature: 'damage-report',
      team: 'workshop',
      environment: process.env.STAGE ?? 'dev',
      model: process.env.MODEL_FAMILY ?? 'unknown',
      traceId: event.requestContext.requestId,
    },
    SYSTEM,
    `Bike ${body.bikeId}: ${body.notes}`,
  );

  return { statusCode: 200, body: JSON.stringify({ summary: answer.text }) };
};
