// src/emf-raw.ts
// Minimal: one metric in the embedded metric format, no library at all
export function logRentalCompleted(stationId: string, durationSeconds: number): void {
  const emf = {
    _aws: {
      Timestamp: Date.now(),
      CloudWatchMetrics: [
        {
          Namespace: 'BikeRental',
          // Two dimension sets: total per service and breakdown per station
          Dimensions: [['service'], ['service', 'station']],
          Metrics: [
            { Name: 'RentalsCompleted', Unit: 'Count' },
            { Name: 'RentalDuration', Unit: 'Seconds' },
          ],
        },
      ],
    },
    service: 'bike-rental',
    station: stationId,
    RentalsCompleted: 1,
    RentalDuration: durationSeconds,
  };
  // One line of JSON on stdout – CloudWatch Logs turns it into metrics
  console.log(JSON.stringify(emf));
}

logRentalCompleted('central-station', 2700);
