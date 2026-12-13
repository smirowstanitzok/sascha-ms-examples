// test/token-manager.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { GitHubOAuthError, refreshUserToken, type TokenSet } from "../src/github-oauth.js";
import { InMemoryTokenStore, type TokenRecord } from "../src/token-store.js";
import { ReauthRequiredError, TokenManager } from "../src/token-manager.js";

const HOUR = 3_600_000;
let clock = 1_000_000_000_000;
const now = () => clock;

function record(overrides: Partial<TokenRecord> = {}): TokenRecord {
  return {
    userId: "anna",
    accessToken: "ghu_old",
    accessTokenExpiresAt: clock + 8 * HOUR,
    refreshToken: "ghr_old",
    refreshTokenExpiresAt: clock + 4000 * HOUR,
    version: 1,
    leaseUntil: 0,
    needsReauth: false,
    ...overrides,
  };
}

function manager(store: InMemoryTokenStore, refresh: typeof refreshUserToken) {
  return new TokenManager({
    store,
    clientId: "Iv1.demo",
    getClientSecret: async () => "secret",
    refresh,
    now,
    sleep: async (ms) => {
      clock += ms;
      await new Promise((r) => setImmediate(r));
    },
  });
}

test("returns the stored token while it is still valid", async () => {
  const store = new InMemoryTokenStore();
  store.put(record());
  let calls = 0;
  const m = manager(store, async () => {
    calls++;
    throw new Error("must not be called");
  });
  assert.equal(await m.getAccessToken("anna"), "ghu_old");
  assert.equal(calls, 0);
});

test("refreshes shortly before expiry and saves the new pair", async () => {
  const store = new InMemoryTokenStore();
  store.put(record({ accessTokenExpiresAt: clock + 60_000 }));
  const m = manager(store, async (o) => {
    assert.equal(o.refreshToken, "ghr_old");
    return newTokens("ghu_new", "ghr_new");
  });
  assert.equal(await m.getAccessToken("anna"), "ghu_new");
  const saved = await store.get("anna");
  assert.equal(saved?.refreshToken, "ghr_new");
  assert.equal(saved?.version, 2);
  assert.equal(saved?.leaseUntil, 0);
});

test("parallel calls from two instances use the refresh token only once", async () => {
  const store = new InMemoryTokenStore();
  store.put(record({ accessTokenExpiresAt: clock - 1 }));
  let calls = 0;
  const slowRefresh: typeof refreshUserToken = async () => {
    calls++;
    for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
    return newTokens("ghu_new", "ghr_new");
  };
  // Two managers simulate two Lambda instances sharing one table.
  const a = manager(store, slowRefresh);
  const b = manager(store, slowRefresh);
  const results = await Promise.all([a.getAccessToken("anna"), b.getAccessToken("anna"), a.getAccessToken("anna")]);
  assert.deepEqual(results, ["ghu_new", "ghu_new", "ghu_new"]);
  assert.equal(calls, 1);
});

test("an invalid refresh token leads to re-authentication", async () => {
  const store = new InMemoryTokenStore();
  store.put(record({ accessTokenExpiresAt: clock - 1 }));
  const m = manager(store, async () => {
    throw new GitHubOAuthError("bad_refresh_token", "The refresh token passed is incorrect or expired.");
  });
  await assert.rejects(m.getAccessToken("anna"), ReauthRequiredError);
  assert.equal((await store.get("anna"))?.needsReauth, true);
});

test("a temporary error keeps the refresh token for the next attempt", async () => {
  const store = new InMemoryTokenStore();
  store.put(record({ accessTokenExpiresAt: clock - 1 }));
  const m = manager(store, async () => {
    throw new GitHubOAuthError("http_502", "Bad gateway", 502);
  });
  await assert.rejects(m.getAccessToken("anna"), /Bad gateway/);
  const saved = await store.get("anna");
  assert.equal(saved?.needsReauth, false);
  assert.equal(saved?.refreshToken, "ghr_old");
});

test("refreshUserToken detects errors in an HTTP 200 response", async () => {
  const fakeFetch = async () =>
    new Response(JSON.stringify({ error: "bad_refresh_token", error_description: "expired" }), { status: 200 });
  await assert.rejects(
    refreshUserToken({ clientId: "c", clientSecret: "s", refreshToken: "ghr_x", fetchImpl: fakeFetch }),
    (err: unknown) => err instanceof GitHubOAuthError && err.code === "bad_refresh_token",
  );
});

test("refreshUserToken calculates expiry times from the response", async () => {
  const fakeFetch = async (_url: string, init?: RequestInit) => {
    assert.match(String(init?.body), /grant_type=refresh_token/);
    return new Response(
      JSON.stringify({
        access_token: "ghu_a",
        expires_in: 28800,
        refresh_token: "ghr_b",
        refresh_token_expires_in: 15897600,
        token_type: "bearer",
        scope: "",
      }),
      { status: 200 },
    );
  };
  const t = await refreshUserToken({ clientId: "c", clientSecret: "s", refreshToken: "ghr_x", fetchImpl: fakeFetch, now });
  assert.equal(t.accessTokenExpiresAt - clock, 8 * HOUR);
  assert.equal(t.refreshToken, "ghr_b");
});

function newTokens(access: string, refresh: string): TokenSet {
  return {
    accessToken: access,
    accessTokenExpiresAt: clock + 8 * HOUR,
    refreshToken: refresh,
    refreshTokenExpiresAt: clock + 4416 * HOUR,
  };
}
