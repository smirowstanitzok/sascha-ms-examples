// src/handler.ts
import { handlers, startServerAndCreateLambdaHandler } from '@as-integrations/aws-lambda';
import { createServer } from './server';

// Create outside the handler so warm invocations reuse the server
const server = createServer();

export const graphql = startServerAndCreateLambdaHandler(
  server,
  handlers.createAPIGatewayProxyEventV2RequestHandler(),
);
