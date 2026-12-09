// src/metrics.ts
import { Metrics } from '@aws-lambda-powertools/metrics';

// Totals: dimension set [service]
export const metrics = new Metrics({
  namespace: 'BikeRental',
  serviceName: 'bike-rental',
});

// Breakdown per station: dimension set [service, station]
export const stationMetrics = new Metrics({
  namespace: 'BikeRental',
  serviceName: 'bike-rental',
});
