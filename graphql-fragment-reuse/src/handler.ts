// src/handler.ts
import { handlers, startServerAndCreateLambdaHandler } from '@as-integrations/aws-lambda';
import { createServer } from './server.js';

export const handler = startServerAndCreateLambdaHandler(
  createServer(),
  handlers.createAPIGatewayProxyEventV2RequestHandler(),
);
