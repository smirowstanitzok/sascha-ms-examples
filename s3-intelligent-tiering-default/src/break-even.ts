// src/break-even.ts
// Rough monthly estimate: S3 Standard vs. S3 Intelligent-Tiering for one bucket.
// Prices: US East (N. Virginia), first 50 TB tier, as of 2026-12-01. Check the S3 pricing page for your region.

export interface Prices {
  standardPerGb: number;
  frequentPerGb: number;
  infrequentPerGb: number;
  archiveInstantPerGb: number;
  monitoringPer1000Objects: number;
}

export const US_EAST_1: Prices = {
  standardPerGb: 0.023,
  frequentPerGb: 0.023,
  infrequentPerGb: 0.0125,
  archiveInstantPerGb: 0.004,
  monitoringPer1000Objects: 0.0025,
};

export interface TierShare {
  frequent: number;
  infrequent: number;
  archiveInstant: number;
}

export interface Estimate {
  storedGb: number;
  standardUsd: number;
  intelligentTieringUsd: number;
  monitoringUsd: number;
  savingUsd: number;
  savingPercent: number;
}

const MIN_MONITORED_KB = 128;

const round = (value: number): number => Math.round(value * 100) / 100;

export function estimate(
  objects: number,
  avgSizeKb: number,
  share: TierShare,
  prices: Prices = US_EAST_1,
): Estimate {
  const total = share.frequent + share.infrequent + share.archiveInstant;
  if (Math.abs(total - 1) > 0.001) {
    throw new Error(`Tier shares must add up to 1, got ${total}`);
  }
  const storedGb = (objects * avgSizeKb) / 1024 / 1024;
  const standardUsd = storedGb * prices.standardPerGb;

  // Objects below 128 KB are not monitored and always stay in the Frequent Access tier.
  const monitored = avgSizeKb >= MIN_MONITORED_KB;
  const effective: TierShare = monitored ? share : { frequent: 1, infrequent: 0, archiveInstant: 0 };
  const monitoringUsd = monitored ? (objects / 1000) * prices.monitoringPer1000Objects : 0;

  const storageUsd =
    storedGb *
    (effective.frequent * prices.frequentPerGb +
      effective.infrequent * prices.infrequentPerGb +
      effective.archiveInstant * prices.archiveInstantPerGb);
  const intelligentTieringUsd = storageUsd + monitoringUsd;
  const savingUsd = standardUsd - intelligentTieringUsd;

  return {
    storedGb: round(storedGb),
    standardUsd: round(standardUsd),
    intelligentTieringUsd: round(intelligentTieringUsd),
    monitoringUsd: round(monitoringUsd),
    savingUsd: round(savingUsd),
    savingPercent: standardUsd === 0 ? 0 : Math.round((savingUsd / standardUsd) * 1000) / 10,
  };
}
