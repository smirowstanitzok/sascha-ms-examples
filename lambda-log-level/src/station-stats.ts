// src/station-stats.ts
export const handler = async (): Promise<{ stations: number }> => {
  // With applicationLogLevel WARN these two lines are filtered by Lambda
  console.debug({ msg: 'starting nightly station statistics' });
  console.info({ msg: 'stations counted', stations: 42 });

  // This line reaches CloudWatch Logs
  console.warn({ msg: 'station without returns for 7 days', stationId: 'harbour-03' });
  return { stations: 42 };
};
