// src/handler.ts
import type { ScheduledHandler } from "aws-lambda";
import { BrokerCredentials } from "./broker-credentials.ts";

const MAINTENANCE_PROVIDER_ARN = requireEnv("MAINTENANCE_PROVIDER_ARN");
const PARTS_PROVIDER_ARN = requireEnv("PARTS_PROVIDER_ARN");
const MAINTENANCE_API_URL = requireEnv("MAINTENANCE_API_URL");
const PARTS_API_URL = requireEnv("PARTS_API_URL");

// Created outside the handler so warm invocations reuse the cache.
const credentials = new BrokerCredentials();

interface Bike {
  id: string;
  station: string;
  kilometers: number;
}

// Fictional data: in a real app this would come from DynamoDB.
const bikesDue: Bike[] = [
  { id: "bike-0815", station: "Hauptbahnhof", kilometers: 2140 },
  { id: "bike-4711", station: "Stadtpark", kilometers: 1980 },
];

export const handler: ScheduledHandler = async () => {
  for (const bike of bikesDue) {
    const brakePadsInStock = await checkStock("brake-pads-v2");
    await createWorkOrder(bike, brakePadsInStock);
  }
};

async function checkStock(partNumber: string): Promise<boolean> {
  const apiKey = await credentials.apiKey(PARTS_PROVIDER_ARN);
  const res = await fetch(`${PARTS_API_URL}/parts/${encodeURIComponent(partNumber)}`, {
    headers: { "x-api-key": apiKey },
  });
  if (res.status === 401) credentials.invalidate(PARTS_PROVIDER_ARN);
  if (!res.ok) throw new Error(`Parts API answered ${res.status}`);
  const body = (await res.json()) as { inStock: number };
  return body.inStock > 0;
}

async function createWorkOrder(bike: Bike, partsReady: boolean, retried = false): Promise<void> {
  const token = await credentials.oauthToken(MAINTENANCE_PROVIDER_ARN, ["workorders:write"]);
  const res = await fetch(`${MAINTENANCE_API_URL}/v1/work-orders`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({
      bikeId: bike.id,
      station: bike.station,
      reason: `Inspection after ${bike.kilometers} km`,
      partsReady,
    }),
  });
  if (res.status === 401 && !retried) {
    // Token was revoked early: drop the cache and try exactly once more.
    credentials.invalidate(MAINTENANCE_PROVIDER_ARN);
    return createWorkOrder(bike, partsReady, true);
  }
  if (!res.ok) throw new Error(`Maintenance API answered ${res.status}`);
  console.log(JSON.stringify({ msg: "work order created", bikeId: bike.id }));
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
