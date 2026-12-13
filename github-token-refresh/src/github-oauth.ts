// src/github-oauth.ts
// Exchanges a GitHub refresh token for a new token pair.

export interface TokenSet {
  accessToken: string;
  accessTokenExpiresAt: number; // epoch milliseconds
  refreshToken: string;
  refreshTokenExpiresAt: number; // epoch milliseconds
}

export class GitHubOAuthError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "GitHubOAuthError";
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

interface RefreshOptions {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  now?: () => number;
  fetchImpl?: FetchLike;
}

const TOKEN_URL = "https://github.com/login/oauth/access_token";

export async function refreshUserToken(opts: RefreshOptions): Promise<TokenSet> {
  const now = opts.now ?? Date.now;
  const doFetch = opts.fetchImpl ?? fetch;

  const body = new URLSearchParams({
    client_id: opts.clientId,
    client_secret: opts.clientSecret,
    grant_type: "refresh_token",
    refresh_token: opts.refreshToken,
  });

  const startedAt = now();
  const res = await doFetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
    // Stay well below the refresh lease (15 s) so two refreshes never overlap.
    signal: AbortSignal.timeout(5_000),
  });

  const text = await res.text();
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new GitHubOAuthError("invalid_response", `Unexpected response (HTTP ${res.status})`, res.status);
  }

  // GitHub may report errors with HTTP 200, so always check the body.
  if (!res.ok || typeof json.error === "string") {
    const code = typeof json.error === "string" ? json.error : `http_${res.status}`;
    const description = typeof json.error_description === "string" ? json.error_description : "Token refresh failed";
    throw new GitHubOAuthError(code, description, res.status);
  }

  const accessToken = json.access_token;
  const refreshToken = json.refresh_token;
  const expiresIn = Number(json.expires_in);
  const refreshExpiresIn = Number(json.refresh_token_expires_in);

  if (typeof accessToken !== "string" || typeof refreshToken !== "string" || !expiresIn || !refreshExpiresIn) {
    throw new GitHubOAuthError("invalid_response", "Response is missing token fields", res.status);
  }

  // Use the time before the request as the base so we never overestimate the lifetime.
  return {
    accessToken,
    accessTokenExpiresAt: startedAt + expiresIn * 1000,
    refreshToken,
    refreshTokenExpiresAt: startedAt + refreshExpiresIn * 1000,
  };
}
