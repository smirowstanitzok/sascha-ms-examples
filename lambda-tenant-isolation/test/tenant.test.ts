// test/tenant.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Context, SQSEvent } from "aws-lambda";
import { tenantForToken } from "../src/authorizer";
import { handler as reportHandler, resetCacheForTests, settingsFor } from "../src/report";
import { createRouter } from "../src/router";
import { loadKnownTenants, parseTenantId, requireKnownTenant } from "../src/tenant-id";

const known = loadKnownTenants("tsv-gruenwald, sc-hafenkante ,INVALID ID!");

test("parseTenantId normalizes and rejects invalid values", () => {
  assert.equal(parseTenantId(" TSV-Gruenwald "), "tsv-gruenwald");
  assert.equal(parseTenantId("a"), undefined);
  assert.equal(parseTenantId("../etc/passwd"), undefined);
  assert.equal(parseTenantId(42), undefined);
});

test("only known tenants pass", () => {
  assert.equal(known.size, 2);
  assert.equal(requireKnownTenant("sc-hafenkante", known), "sc-hafenkante");
  assert.throws(() => requireKnownTenant("rv-unbekannt", known), /Unknown or invalid tenant/);
});

test("authorizer maps token to tenant", () => {
  const tokens = { "token-a": "tsv-gruenwald", "token-b": "rv-moorbach" };
  assert.equal(tenantForToken("Bearer token-a", tokens, known), "tsv-gruenwald");
  assert.equal(tenantForToken("Bearer token-b", tokens, known), undefined); // not registered
  assert.equal(tenantForToken(undefined, tokens, known), undefined);
});

test("router invokes per tenant and reports bad messages", async () => {
  const calls: string[] = [];
  const route = createRouter(async (tenantId) => {
    calls.push(tenantId);
  }, known);
  const event = {
    Records: [
      { messageId: "m1", body: JSON.stringify({ clubId: "tsv-gruenwald" }) },
      { messageId: "m2", body: JSON.stringify({ clubId: "fremder-verein" }) },
      { messageId: "m3", body: "no json" },
    ],
  } as unknown as SQSEvent;
  const result = await route(event);
  assert.deepEqual(calls, ["tsv-gruenwald"]);
  assert.deepEqual(result.batchItemFailures.map((f) => f.itemIdentifier), ["m2", "m3"]);
});

test("cache guard stops a second tenant in the same environment", async () => {
  resetCacheForTests();
  await settingsFor("tsv-gruenwald");
  await assert.rejects(() => settingsFor("sc-hafenkante"), /more than one tenant/);
  resetCacheForTests();
});

test("report handler needs a tenant ID", async () => {
  resetCacheForTests();
  const ctx = { tenantId: "sc-hafenkante" } as Context;
  const result = await reportHandler({ kind: "recalculate", requestedBy: "test" }, ctx);
  assert.deepEqual(result, { ok: true });
  await assert.rejects(() => reportHandler({ kind: "recalculate", requestedBy: "test" }, {} as Context), /Missing tenant ID/);
  resetCacheForTests();
});
