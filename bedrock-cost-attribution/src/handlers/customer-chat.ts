// src/handlers/customer-chat.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { askModel } from '../bedrock-client';

const SYSTEM = 'You answer questions from customers of a bike rental. ' +
  'Answer in a friendly, brief way and only about rentals, prices and returns.';

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const body = JSON.parse(event.body ?? '{}') as { customerRef?: string; question?: string };
  if (!body.question) {
    return { statusCode: 400, body: JSON.stringify({ error: 'question is required' }) };
  }

  const answer = await askModel(
    {
      feature: 'customer-chat',
      team: 'service',
      environment: process.env.STAGE ?? 'dev',
      model: process.env.MODEL_FAMILY ?? 'unknown',
      // Pseudonymous customer number from your own system, no email address
      userRef: body.customerRef,
      traceId: event.requestContext.requestId,
    },
    SYSTEM,
    body.question,
  );

  return { statusCode: 200, body: JSON.stringify({ answer: answer.text }) };
};
