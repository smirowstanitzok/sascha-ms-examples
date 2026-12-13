// src/handler.ts
import { ConditionalCheckFailedException, DeleteItemCommand, DynamoDBClient, PutItemCommand } from '@aws-sdk/client-dynamodb';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { dedupeKey, priorityOf, toChatText, type HealthEvent } from './health';

const ddb = new DynamoDBClient({});
const ssm = new SSMClient({});
const TABLE = process.env.DEDUPE_TABLE!;
const WEBHOOK_PARAM = process.env.WEBHOOK_PARAM!;
const TTL_DAYS = 30;

let webhookUrl: string | undefined;

async function getWebhookUrl(): Promise<string> {
  // Read once per execution environment, not on every invocation
  if (!webhookUrl) {
    const out = await ssm.send(new GetParameterCommand({ Name: WEBHOOK_PARAM, WithDecryption: true }));
    webhookUrl = out.Parameter?.Value;
    if (!webhookUrl) throw new Error(`Parameter ${WEBHOOK_PARAM} is empty`);
  }
  return webhookUrl;
}

// Returns false if the message was already delivered
async function claim(key: string): Promise<boolean> {
  try {
    await ddb.send(
      new PutItemCommand({
        TableName: TABLE,
        Item: {
          pk: { S: key },
          expiresAt: { N: String(Math.floor(Date.now() / 1000) + TTL_DAYS * 86400) },
        },
        ConditionExpression: 'attribute_not_exists(pk)',
      }),
    );
    return true;
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) return false;
    throw err;
  }
}

async function release(key: string): Promise<void> {
  await ddb.send(new DeleteItemCommand({ TableName: TABLE, Key: { pk: { S: key } } }));
}

export async function handler(event: HealthEvent): Promise<void> {
  const key = dedupeKey(event);
  if (!(await claim(key))) {
    console.log(JSON.stringify({ msg: 'duplicate skipped', key }));
    return;
  }
  try {
    const res = await fetch(await getWebhookUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: toChatText(event) }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Webhook answered ${res.status}`);
    console.log(JSON.stringify({ msg: 'sent', key, priority: priorityOf(event.detail), service: event.detail.service }));
  } catch (err) {
    // Release the claim so the next retry can deliver the message
    await release(key);
    throw err;
  }
}
