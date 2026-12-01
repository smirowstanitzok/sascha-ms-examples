// test/broker-credentials.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { GetApiKeyCommand, GetOAuthTokenCommand } from "@aws-sdk/client-credentialbroker";
import { BrokerCredentials, type BrokerSender } from "../src/broker-credentials.ts";

const ARN = "arn:aws:credentialbroker:eu-central-1:111122223333:credentialproviderpool/pool-1/credentialprovider/prov-1";

function fakeClient(clock: { now: number }) {
  const calls: string[] = [];
  const client = {
    async send(command: GetOAuthTokenCommand | GetApiKeyCommand) {
      if (command instanceof GetOAuthTokenCommand) {
        calls.push(`token:${command.input.grantType}`);
        return {
          accessToken: `token-${calls.length}`,
          expiresAt: new Date(clock.now + 10 * 60_000),
          $metadata: {},
        };
      }
      calls.push("apikey");
      return { apiKey: "secret-key", $metadata: {} };
    },
  } as BrokerSender;
  return { client, calls };
}

test("reuses a valid token instead of calling the broker again", async () => {
  const clock = { now: 0 };
  const { client, calls } = fakeClient(clock);
  const creds = new BrokerCredentials(client, () => clock.now);

  const first = await creds.oauthToken(ARN, ["workorders:write"]);
  clock.now += 5 * 60_000;
  const second = await creds.oauthToken(ARN, ["workorders:write"]);

  assert.equal(first, second);
  assert.deepEqual(calls, ["token:CLIENT_CREDENTIALS"]);
});

test("fetches a new token shortly before expiry", async () => {
  const clock = { now: 0 };
  const { client, calls } = fakeClient(clock);
  const creds = new BrokerCredentials(client, () => clock.now);

  await creds.oauthToken(ARN);
  clock.now += 9 * 60_000 + 1; // inside the one-minute safety margin
  await creds.oauthToken(ARN);

  assert.equal(calls.length, 2);
});

test("invalidate forces a fresh API key", async () => {
  const clock = { now: 0 };
  const { client, calls } = fakeClient(clock);
  const creds = new BrokerCredentials(client, () => clock.now);

  await creds.apiKey(ARN);
  await creds.apiKey(ARN);
  creds.invalidate(ARN);
  await creds.apiKey(ARN);

  assert.deepEqual(calls, ["apikey", "apikey"]);
});
