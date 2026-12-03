// test/process.test.ts
import { describe as group, expect, it } from "vitest";
import { processEvent, type RentalStore } from "../src/process.js";
import { describe, endRental, priceFor, type Rental } from "../src/rental.js";
import { RentalEventSchema } from "../src/schemas.js";
import { textFor } from "../src/notifications.js";

function memoryStore() {
  const rentals = new Map<string, Rental>();
  const flagged: string[] = [];
  const store: RentalStore = {
    get: async (id) => rentals.get(id),
    put: async (r) => {
      rentals.set(r.rentalId, r);
    },
    flagBike: async (bikeId) => {
      flagged.push(bikeId);
    },
  };
  return { store, rentals, flagged };
}

const base = { id: "evt-1", source: "bike-rental.app", time: "2026-12-03T10:00:00Z" };

const started = RentalEventSchema.parse({
  ...base,
  "detail-type": "RentalStarted",
  detail: { rentalId: "R-1", bikeId: "BIKE-7", stationId: "ST-HBF", startedAt: "2026-12-03T10:00:00Z" },
});

const ended = RentalEventSchema.parse({
  ...base,
  "detail-type": "RentalEnded",
  detail: { rentalId: "R-1", bikeId: "BIKE-7", stationId: "ST-PARK", endedAt: "2026-12-03T10:25:30Z" },
});

group("processEvent", () => {
  it("starts and ends a rental", async () => {
    const { store, rentals } = memoryStore();
    await processEvent(started, store);
    expect(rentals.get("R-1")?.status).toBe("active");

    const msg = await processEvent(ended, store);
    expect(msg).toBe("ended: R-1");
    const rental = rentals.get("R-1");
    expect(rental?.status).toBe("ended");
    if (rental?.status === "ended") {
      // 26 started minutes * 10 cents + 100 cents base fee
      expect(rental.priceCents).toBe(360);
    }
  });

  it("reports damage", async () => {
    const { store, flagged } = memoryStore();
    const damaged = RentalEventSchema.parse({
      ...base,
      "detail-type": "BikeDamaged",
      detail: { bikeId: "BIKE-9", reportedAt: "2026-12-03T11:00:00Z", description: "Loose chain" },
    });
    await processEvent(damaged, store);
    expect(flagged).toEqual(["BIKE-9"]);
  });

  it("rejects ending an unknown rental", async () => {
    const { store } = memoryStore();
    await expect(processEvent(ended, store)).rejects.toThrow(/Unknown rental/);
  });
});

group("RentalEventSchema", () => {
  it("rejects unknown event types", () => {
    const result = RentalEventSchema.safeParse({ ...base, "detail-type": "BikeStolen", detail: {} });
    expect(result.success).toBe(false);
  });

  it("rejects missing fields in the matching branch", () => {
    const result = RentalEventSchema.safeParse({
      ...base,
      "detail-type": "RentalEnded",
      detail: { rentalId: "R-1", bikeId: "BIKE-7", stationId: "ST-PARK" },
    });
    expect(result.success).toBe(false);
  });
});

group("Rental", () => {
  it("does not end a rental twice", () => {
    const active: Rental = { status: "active", rentalId: "R-2", bikeId: "BIKE-1", startedAt: "2026-12-03T09:00:00Z" };
    const done = endRental(active, "2026-12-03T09:10:00Z");
    expect(describe(done)).toBe("Bike BIKE-1 returned, price EUR 2.00");
    expect(() => endRental(done, "2026-12-03T09:20:00Z")).toThrow(/already ended/);
  });

  it("rejects negative time ranges", () => {
    expect(() => priceFor("2026-12-03T10:00:00Z", "2026-12-03T09:00:00Z")).toThrow(/Invalid time range/);
  });
});

group("textFor", () => {
  it("picks the text matching the event type", () => {
    if (ended["detail-type"] === "RentalEnded") {
      expect(textFor(ended)).toBe("Thank you! Bike BIKE-7 is parked at station ST-PARK.");
    }
  });
});
