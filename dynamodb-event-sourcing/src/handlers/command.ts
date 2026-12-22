// src/handlers/command.ts
// HTTP API: POST /bikes/{bikeId}/{action} – loads events, decides, appends new events
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { decide, replay, DomainError, type BikeCommand } from '../domain/bike.js';
import { appendEvents, loadEvents, ConcurrencyError } from '../event-store.js';

const TABLE = process.env.EVENTS_TABLE!;
const MAX_ATTEMPTS = 3;

function toCommand(action: string | undefined, body: Record<string, unknown>): BikeCommand {
  switch (action) {
    case 'register':
      return { type: 'RegisterBike', model: String(body.model ?? '') };
    case 'rent':
      return { type: 'RentBike', customerId: String(body.customerId ?? '') };
    case 'return':
      return { type: 'ReturnBike', minutes: Number(body.minutes ?? 0) };
    case 'repair':
      return { type: 'SendToRepair', reason: String(body.reason ?? '') };
    default:
      throw new DomainError(`Unknown action: ${action}`);
  }
}

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const bikeId = event.pathParameters?.bikeId;
  if (!bikeId) return json(400, { error: 'bikeId missing' });
  const streamId = `bike#${bikeId}`;

  try {
    const command = toCommand(event.pathParameters?.action, JSON.parse(event.body ?? '{}'));

    // Optimistic concurrency: on conflict, reload and decide again
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const history = await loadEvents(TABLE, streamId);
      const state = replay(history);
      const newEvents = decide(command, state);
      try {
        const stored = await appendEvents(TABLE, streamId, history.length, newEvents);
        return json(201, { streamId, version: stored.at(-1)?.version, events: stored.map((e) => e.type) });
      } catch (err) {
        if (!(err instanceof ConcurrencyError) || attempt === MAX_ATTEMPTS) throw err;
      }
    }
    return json(500, { error: 'unreachable' });
  } catch (err) {
    if (err instanceof DomainError) return json(422, { error: err.message });
    if (err instanceof ConcurrencyError) return json(409, { error: err.message });
    throw err;
  }
}
