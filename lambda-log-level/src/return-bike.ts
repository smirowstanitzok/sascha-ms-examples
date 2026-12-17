// src/return-bike.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

type ReturnRequest = { rentalId: string; stationId: string; damaged?: boolean };

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  // Only visible when the application log level is DEBUG or TRACE
  console.debug({ msg: 'raw request received', bodyLength: event.body?.length ?? 0 });

  let request: ReturnRequest;
  try {
    request = JSON.parse(event.body ?? '{}') as ReturnRequest;
  } catch {
    // Logs as WARN: the caller sent something we cannot read
    console.warn({ msg: 'invalid JSON in request body' });
    return { statusCode: 400, body: JSON.stringify({ error: 'invalid JSON' }) };
  }

  if (!request.rentalId || !request.stationId) {
    console.warn({ msg: 'missing fields', hasRentalId: !!request.rentalId, hasStationId: !!request.stationId });
    return { statusCode: 400, body: JSON.stringify({ error: 'rentalId and stationId are required' }) };
  }

  // One object per log line: the fields become queryable in Logs Insights
  console.info({ msg: 'bike returned', rentalId: request.rentalId, stationId: request.stationId });

  if (request.damaged) {
    // Error objects get errorType, errorMessage and stackTrace in the JSON log
    console.error('damage reported', new Error(`rental ${request.rentalId} returned damaged`));
  }

  return { statusCode: 200, body: JSON.stringify({ ok: true }) };
};
