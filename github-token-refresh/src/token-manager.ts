// src/token-manager.ts
// Returns a valid GitHub user token and refreshes it exactly once when needed.

import { GitHubOAuthError, refreshUserToken, type TokenSet } from "./github-oauth.js";
import type { TokenStore } from "./token-store.js";

export class ReauthRequiredError extends Error {
  constructor(public readonly userId: string) {
    super(`User ${userId} must sign in with GitHub again`);
    this.name = "ReauthRequiredError";
  }
}

export interface TokenManagerOptions {
  store: TokenStore;
  clientId: string;
  getClientSecret: () => Promise<string>;
  refresh?: typeof refreshUserToken;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  refreshMarginMs?: number; // refresh this long before expiry
  leaseMs?: number; // how long a refresh may take
  waitTimeoutMs?: number; // how long others wait for the refresh
}

// Error codes after which a retry makes no sense: the user has to sign in again.
const FATAL_CODES = new Set(["bad_refresh_token", "incorrect_client_credentials", "unverified_user_email"]);

export class TokenManager {
  private readonly now: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly refresh: typeof refreshUserToken;
  private readonly margin: number;
  private readonly leaseMs: number;
  private readonly waitTimeoutMs: number;
  private readonly inFlight = new Map<string, Promise<string>>();

  constructor(private readonly opts: TokenManagerOptions) {
    this.now = opts.now ?? Date.now;
    this.sleep = opts.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.refresh = opts.refresh ?? refreshUserToken;
    this.margin = opts.refreshMarginMs ?? 5 * 60_000;
    this.leaseMs = opts.leaseMs ?? 15_000;
    this.waitTimeoutMs = opts.waitTimeoutMs ?? 10_000;
  }

  async getAccessToken(userId: string): Promise<string> {
    // Within one Lambda instance: share a running refresh instead of starting a second one.
    const running = this.inFlight.get(userId);
    if (running) return running;

    const promise = this.resolve(userId).finally(() => this.inFlight.delete(userId));
    this.inFlight.set(userId, promise);
    return promise;
  }

  private async resolve(userId: string): Promise<string> {
    const deadline = this.now() + this.waitTimeoutMs;

    while (this.now() < deadline) {
      const record = await this.opts.store.get(userId);
      if (!record || record.needsReauth) throw new ReauthRequiredError(userId);

      const now = this.now();
      if (record.accessTokenExpiresAt - now > this.margin) return record.accessToken;
      if (record.refreshTokenExpiresAt <= now) {
        await this.opts.store.markNeedsReauth(userId, record.version);
        throw new ReauthRequiredError(userId);
      }

      // Across Lambda instances: only the holder of the lease may use the refresh token.
      const gotLease = await this.opts.store.tryAcquireLease(userId, record.version, now + this.leaseMs, now);
      if (gotLease) return this.refreshAndSave(userId, record.version, record.refreshToken);

      // Someone else is refreshing right now: wait briefly and read again.
      await this.sleep(250);
    }
    throw new Error(`Timed out waiting for token refresh of user ${userId}`);
  }

  private async refreshAndSave(userId: string, version: number, refreshToken: string): Promise<string> {
    let tokens: TokenSet;
    try {
      tokens = await this.refresh({
        clientId: this.opts.clientId,
        clientSecret: await this.opts.getClientSecret(),
        refreshToken,
        now: this.now,
      });
    } catch (err) {
      if (err instanceof GitHubOAuthError && FATAL_CODES.has(err.code)) {
        await this.opts.store.markNeedsReauth(userId, version);
        throw new ReauthRequiredError(userId);
      }
      // Temporary error: the lease simply expires, the next call tries again.
      throw err;
    }
    await this.opts.store.saveRefreshed(userId, version, tokens);
    return tokens.accessToken;
  }
}
