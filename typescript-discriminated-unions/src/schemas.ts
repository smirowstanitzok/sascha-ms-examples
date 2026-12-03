// src/schemas.ts
import { z } from "zod";

const isoDate = z.iso.datetime();

// Zod checks at runtime what TypeScript only knows at compile time.
const envelope = { id: z.string(), source: z.literal("bike-rental.app"), time: isoDate };

export const RentalEventSchema = z.discriminatedUnion("detail-type", [
  z.object({
    ...envelope,
    "detail-type": z.literal("RentalStarted"),
    detail: z.object({
      rentalId: z.string(),
      bikeId: z.string(),
      stationId: z.string(),
      startedAt: isoDate,
    }),
  }),
  z.object({
    ...envelope,
    "detail-type": z.literal("RentalEnded"),
    detail: z.object({
      rentalId: z.string(),
      bikeId: z.string(),
      stationId: z.string(),
      endedAt: isoDate,
    }),
  }),
  z.object({
    ...envelope,
    "detail-type": z.literal("BikeDamaged"),
    detail: z.object({
      bikeId: z.string(),
      reportedAt: isoDate,
      description: z.string().min(1).max(500),
    }),
  }),
]);

export type ParsedRentalEvent = z.output<typeof RentalEventSchema>;
