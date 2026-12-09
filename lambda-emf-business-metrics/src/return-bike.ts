// src/return-bike.ts
import { MetricUnit } from '@aws-lambda-powertools/metrics';
import { logMetrics } from '@aws-lambda-powertools/metrics/middleware';
import middy from '@middy/core';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { metrics, stationMetrics } from './metrics.js';

interface ReturnRequest {
  bikeId: string;
  stationId: string;
  rentalStartedAt: string; // ISO timestamp
  priceCents: number;
}

// Allowed stations: limits the number of dimension values (and therefore the cost)
const KNOWN_STATIONS = new Set(['central-station', 'old-town', 'campus', 'harbor']);

function parseRequest(body: string | undefined): ReturnRequest | undefined {
  if (!body) return undefined;
  try {
    const data = JSON.parse(body) as Partial<ReturnRequest>;
    if (
      typeof data.bikeId !== 'string' ||
      typeof data.stationId !== 'string' ||
      typeof data.rentalStartedAt !== 'string' ||
      typeof data.priceCents !== 'number' ||
      Number.isNaN(Date.parse(data.rentalStartedAt))
    ) {
      return undefined;
    }
    return data as ReturnRequest;
  } catch {
    return undefined;
  }
}

const lambdaHandler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> => {
  const request = parseRequest(event.body);
  if (!request) {
    metrics.addMetric('InvalidReturnRequests', MetricUnit.Count, 1);
    return { statusCode: 400, body: JSON.stringify({ message: 'Invalid request' }) };
  }

  const durationSeconds = Math.max(
    0,
    Math.round((Date.now() - Date.parse(request.rentalStartedAt)) / 1000),
  );

  // Totals across all stations
  metrics.addMetric('RentalsCompleted', MetricUnit.Count, 1);
  metrics.addMetric('RentalDuration', MetricUnit.Seconds, durationSeconds);
  metrics.addMetric('RevenueCents', MetricUnit.Count, request.priceCents);

  // The same values again per station (unknown stations end up in "other")
  const station = KNOWN_STATIONS.has(request.stationId) ? request.stationId : 'other';
  stationMetrics.addDimension('station', station);
  stationMetrics.addMetric('RentalsCompleted', MetricUnit.Count, 1);
  stationMetrics.addMetric('RevenueCents', MetricUnit.Count, request.priceCents);

  // High cardinality belongs in metadata, not in dimensions
  metrics.addMetadata('bikeId', request.bikeId);

  return { statusCode: 200, body: JSON.stringify({ message: 'Return booked', durationSeconds }) };
};

// Both instances write their metrics to stdout as an EMF line after every invocation
export const handler = middy(lambdaHandler)
  .use(logMetrics(metrics))
  .use(logMetrics(stationMetrics));
