// src/handler.test.ts
import { expect, it } from 'vitest';
import type { LambdaEvent } from '@hono/aws-lambda';
import { handler } from './handler.js';

it('answers an HTTP API event', async () => {
  // Minimal payload format 2.0 event, as the HTTP API sends it
  const event = {
    version: '2.0',
    routeKey: '$default',
    rawPath: '/health',
    rawQueryString: '',
    headers: { host: 'example.execute-api.eu-central-1.amazonaws.com' },
    body: null,
    isBase64Encoded: false,
    requestContext: {
      domainName: 'example.execute-api.eu-central-1.amazonaws.com',
      http: { method: 'GET', path: '/health', protocol: 'HTTP/1.1', sourceIp: '127.0.0.1', userAgent: 'test' },
    },
  } as unknown as LambdaEvent;

  const res = await handler(event);
  expect(res.statusCode).toBe(200);
  expect(JSON.parse(res.body)).toEqual({ status: 'ok' });
});
