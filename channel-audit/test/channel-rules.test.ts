// test/channel-rules.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkChannel } from "../src/channel-rules.js";

const now = new Date("2027-01-15T12:00:00Z");

test("valid channel without findings", () => {
  const findings = checkChannel(
    {
      name: "team-bike-rental",
      purpose: "Coordination in the bike rental team",
      numMembers: 8,
      createdAt: new Date("2026-06-01T00:00:00Z"),
    },
    now,
  );
  assert.deepEqual(findings, []);
});

test("missing prefix and missing purpose are reported", () => {
  const findings = checkChannel(
    { name: "general-stuff", purpose: "", numMembers: 5, createdAt: now },
    now,
  );
  assert.deepEqual(
    findings.map((f) => f.rule),
    ["prefix", "purpose"],
  );
});

test("abandoned channel is suggested for archiving", () => {
  const findings = checkChannel(
    {
      name: "proj-warehouse-move",
      purpose: "Moving the warehouse",
      numMembers: 1,
      createdAt: new Date("2026-10-01T00:00:00Z"),
    },
    now,
  );
  assert.equal(findings.length, 1);
  assert.match(findings[0].message, /candidate for archiving/);
});

test("name that is too long is reported", () => {
  const findings = checkChannel(
    {
      name: "proj-new-rental-station-at-central-station-north",
      purpose: "Planning",
      numMembers: 4,
      createdAt: now,
    },
    now,
  );
  assert.deepEqual(
    findings.map((f) => f.rule),
    ["length"],
  );
});
