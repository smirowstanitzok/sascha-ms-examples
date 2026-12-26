// src/handler.ts
import type { S3Event } from 'aws-lambda';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { belegAuslesen } from './beleg-auslesen.js';
import { BelegSchema } from './beleg-schema.js';
import { belegPruefen } from './beleg-pruefen.js';

const TABLE_NAME = process.env.TABLE_NAME ?? '';
const MODEL_ID = process.env.MODEL_ID ?? 'eu.anthropic.claude-haiku-5-5';
const MAX_BYTES = 10 * 1024 * 1024;

const s3 = new S3Client({});
// The first schema can take up to about 90 s to compile, hence the generous timeout.
const bedrock = new BedrockRuntimeClient({ requestHandler: { requestTimeout: 120_000 } });
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// S3 encodes object keys in the event: spaces arrive as "+".
export function s3KeyDekodieren(key: string): string {
  return decodeURIComponent(key.replace(/\+/g, ' '));
}

export function istPdf(bytes: Uint8Array): boolean {
  return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-';
}

export const handler = async (event: S3Event): Promise<void> => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = s3KeyDekodieren(record.s3.object.key);

    if (record.s3.object.size > MAX_BYTES) {
      await speichern(key, { status: 'ABGELEHNT', hinweise: ['File larger than 10 MB'] });
      continue;
    }

    const objekt = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const bytes = await objekt.Body!.transformToByteArray();
    if (!istPdf(bytes)) {
      await speichern(key, { status: 'ABGELEHNT', hinweise: ['Not a PDF file'] });
      continue;
    }

    // Technical errors (throttling, timeout) surface here as exceptions:
    // Lambda retries, then the event ends up in the failure destination.
    const roh = await belegAuslesen(bedrock, bytes, MODEL_ID);

    const geprueft = BelegSchema.safeParse(roh);
    if (!geprueft.success) {
      const hinweise = geprueft.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      await speichern(key, { status: 'PRUEFEN', hinweise, roh });
      continue;
    }

    const ergebnis = belegPruefen(geprueft.data);
    await speichern(key, { ...ergebnis, daten: geprueft.data });
    console.info(JSON.stringify({ key, status: ergebnis.status, hinweise: ergebnis.hinweise.length }));
  }
};

async function speichern(key: string, inhalt: Record<string, unknown>): Promise<void> {
  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: { pk: `BELEG#${key}`, key, modelId: MODEL_ID, erstelltAm: new Date().toISOString(), ...inhalt },
        // Idempotency: a second event for the same file overwrites nothing.
        ConditionExpression: 'attribute_not_exists(pk)',
      }),
    );
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      console.info(JSON.stringify({ key, info: 'already processed' }));
      return;
    }
    throw err;
  }
}
