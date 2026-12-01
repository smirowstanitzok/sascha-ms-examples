// src/broker-credentials.ts
import {
  CredentialBrokerClient,
  GetApiKeyCommand,
  GetOAuthTokenCommand,
  type GetApiKeyCommandOutput,
  type GetOAuthTokenCommandOutput,
} from "@aws-sdk/client-credentialbroker";

// Minimal interface so tests can pass a fake client.
export interface BrokerSender {
  send(command: GetOAuthTokenCommand): Promise<GetOAuthTokenCommandOutput>;
  send(command: GetApiKeyCommand): Promise<GetApiKeyCommandOutput>;
}

interface CachedValue {
  value: string;
  validUntil: number;
}

// Refresh tokens one minute before they expire.
const SAFETY_MARGIN_MS = 60_000;
// API keys can be rotated centrally, so keep them only briefly.
const API_KEY_TTL_MS = 5 * 60_000;
// Fallback if the broker does not return expiresAt.
const DEFAULT_TOKEN_TTL_MS = 5 * 60_000;

export class BrokerCredentials {
  private readonly cache = new Map<string, CachedValue>();

  constructor(
    private readonly client: BrokerSender = new CredentialBrokerClient({}),
    private readonly now: () => number = Date.now,
  ) {}

  // Client credentials grant (M2M): token for the workload itself.
  async oauthToken(providerArn: string, scopes: string[] = []): Promise<string> {
    const key = `oauth|${providerArn}|${[...scopes].sort().join(" ")}`;
    const hit = this.cache.get(key);
    if (hit && hit.validUntil > this.now()) return hit.value;

    const res = await this.client.send(
      new GetOAuthTokenCommand({
        credentialProviderArn: providerArn,
        grantType: "CLIENT_CREDENTIALS",
        scopes: scopes.length > 0 ? scopes : undefined,
      }),
    );
    if (!res.accessToken) {
      throw new Error(
        `Credential Broker returned no access token (session status: ${res.sessionStatus ?? "none"})`,
      );
    }
    const expiresAt = res.expiresAt?.getTime() ?? this.now() + DEFAULT_TOKEN_TTL_MS;
    this.cache.set(key, { value: res.accessToken, validUntil: expiresAt - SAFETY_MARGIN_MS });
    return res.accessToken;
  }

  // Static API key that the broker keeps in Secrets Manager.
  async apiKey(providerArn: string): Promise<string> {
    const key = `apikey|${providerArn}`;
    const hit = this.cache.get(key);
    if (hit && hit.validUntil > this.now()) return hit.value;

    const res = await this.client.send(new GetApiKeyCommand({ credentialProviderArn: providerArn }));
    if (!res.apiKey) throw new Error("Credential Broker returned no API key");
    this.cache.set(key, { value: res.apiKey, validUntil: this.now() + API_KEY_TTL_MS });
    return res.apiKey;
  }

  // Call this after a 401 so the next call fetches fresh credentials.
  invalidate(providerArn: string): void {
    for (const key of this.cache.keys()) {
      if (key.includes(`|${providerArn}`)) this.cache.delete(key);
    }
  }
}
