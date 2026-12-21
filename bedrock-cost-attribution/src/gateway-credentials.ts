// src/gateway-credentials.ts
import { AssumeRoleCommand, STSClient } from '@aws-sdk/client-sts';
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';

const sts = new STSClient({});
const cache = new Map<string, { client: BedrockRuntimeClient; expiresAt: number }>();

// One Bedrock client per person and team, cached until shortly before the session expires
export async function clientFor(userRef: string, team: string): Promise<BedrockRuntimeClient> {
  const key = `${userRef}|${team}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt - Date.now() > 5 * 60_000) {
    return hit.client;
  }

  const { Credentials } = await sts.send(
    new AssumeRoleCommand({
      RoleArn: process.env.BEDROCK_CALLER_ROLE_ARN,
      RoleSessionName: userRef, // shows up as identity.arn in the invocation logs
      DurationSeconds: 3600,
      Tags: [
        { Key: 'user_ref', Value: userRef },
        { Key: 'team', Value: team },
      ],
    }),
  );
  if (!Credentials?.AccessKeyId || !Credentials.SecretAccessKey || !Credentials.SessionToken) {
    throw new Error('AssumeRole returned no credentials');
  }

  const client = new BedrockRuntimeClient({
    credentials: {
      accessKeyId: Credentials.AccessKeyId,
      secretAccessKey: Credentials.SecretAccessKey,
      sessionToken: Credentials.SessionToken,
    },
  });
  cache.set(key, { client, expiresAt: Credentials.Expiration?.getTime() ?? Date.now() + 3_600_000 });
  return client;
}
