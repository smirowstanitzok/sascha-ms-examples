// src/handler.ts
// Example: a Lambda behind API Gateway that reads the GitHub profile of a signed-in user.

import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { SSMClient, GetParameterCommand } from "@aws-sdk/client-ssm";
import { DynamoTokenStore } from "./token-store.js";
import { ReauthRequiredError, TokenManager } from "./token-manager.js";

const ssm = new SSMClient({});
let cachedSecret: string | undefined;

async function getClientSecret(): Promise<string> {
  if (!cachedSecret) {
    const res = await ssm.send(
      new GetParameterCommand({ Name: process.env.CLIENT_SECRET_PARAM!, WithDecryption: true }),
    );
    cachedSecret = res.Parameter!.Value!;
  }
  return cachedSecret;
}

// Created once per Lambda instance so the in-memory deduplication applies.
const tokens = new TokenManager({
  store: new DynamoTokenStore(process.env.TOKEN_TABLE!),
  clientId: process.env.GITHUB_CLIENT_ID!,
  getClientSecret,
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  // In a real app the user ID comes from your own session or authorizer.
  const userId = event.headers["x-demo-user"];
  if (!userId) return { statusCode: 400, body: "Missing x-demo-user header" };

  try {
    const accessToken = await tokens.getAccessToken(userId);
    const res = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (res.status === 401) return { statusCode: 401, body: "GitHub rejected the token, please sign in again" };
    const user = (await res.json()) as { login: string };
    return { statusCode: 200, body: JSON.stringify({ login: user.login }) };
  } catch (err) {
    if (err instanceof ReauthRequiredError) {
      return { statusCode: 401, body: JSON.stringify({ reauth: true }) };
    }
    console.error("Token error", { name: (err as Error).name, message: (err as Error).message });
    return { statusCode: 503, body: "GitHub sign-in temporarily unavailable" };
  }
}
