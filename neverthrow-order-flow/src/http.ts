// src/http.ts
import type { APIGatewayProxyResultV2 } from 'aws-lambda';
import type { Result } from 'neverthrow';
import { assertNever, type OrderError } from './errors.ts';
import type { Order } from './types.ts';

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function errorToResponse(error: OrderError): APIGatewayProxyResultV2 {
  switch (error.kind) {
    case 'ValidationFailed':
      return json(400, { message: 'Invalid order', issues: error.issues });
    case 'BookNotFound':
      return json(404, { message: `Book ${error.isbn} not found` });
    case 'OutOfStock':
      return json(409, {
        message: 'Not enough stock',
        requested: error.requested,
        available: error.available,
      });
    case 'CouponInvalid':
      return json(422, { message: `Coupon ${error.code} is invalid` });
    case 'DatabaseUnavailable':
      console.error('Database error', error.cause);
      return json(503, { message: 'Please try again later' });
    default:
      return assertNever(error);
  }
}

export function toHttpResponse(result: Result<Order, OrderError>): APIGatewayProxyResultV2 {
  return result.match((order) => json(201, order), errorToResponse);
}
