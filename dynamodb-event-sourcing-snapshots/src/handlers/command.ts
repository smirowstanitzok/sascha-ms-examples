// src/handlers/command.ts
// HTTP API: POST /bikes/{bikeId}/{action} – load (with snapshot), decide, append, maybe snapshot
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { decide, replay, DomainError, type BikeCommand } from '../domain/bike.js';
import { appendEvents, loadEvents, ConcurrencyError } from '../event-store.js';
import { getSnapshot, saveSnapshot } from '../snapshot-store.js';
import { loadBike, shouldSnapshot, STATE_SCHEMA } from '../aggregate.js';

const EVENTS_TABLE = process.env.EVENTS_TABLE!;
const SNAPSHOT_TABLE = process.env.SNAPSHOT_TABLE!;
const MAX_ATTEMPTS = 3;

const ports = {
  getSnapshot: (streamId: string) => getSnapshot(SNAPSHOT_TABLE, streamId),
  loadEvents: (streamId: string, afterVersion: number) => loadEvents(EVENTS_TABLE, streamId, afterVersion),
};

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

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const loaded = await loadBike(ports, streamId);
      const newEvents = decide(command, loaded.state);
      try {
        // Important: expectedVersion is loaded.version, no longer the length of the history
        const stored = await appendEvents(EVENTS_TABLE, streamId, loaded.version, newEvents);
        const newVersion = stored.at(-1)!.version;

        if (shouldSnapshot(newVersion, loaded.snapshotVersion)) {
          // Only build snapshots from events that are already stored
          const state = replay(stored, loaded.state);
          try {
            await saveSnapshot(SNAPSHOT_TABLE, {
              streamId,
              version: newVersion,
              stateSchema: STATE_SCHEMA,
              state,
              takenAt: new Date().toISOString(),
            });
          } catch (err) {
            // A snapshot is only a cache: log the failure, but do not fail the request
            console.warn('Snapshot not saved', { streamId, newVersion, err });
          }
        }

        return json(201, { streamId, version: newVersion, replayed: loaded.replayed });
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
