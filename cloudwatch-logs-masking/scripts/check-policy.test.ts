// scripts/check-policy.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadPolicy, matchSamples, validatePolicy, type Policy } from "./check-policy.ts";

const valid = (): Policy => ({
  Name: "test",
  Version: "2021-06-01",
  Configuration: { CustomDataIdentifier: [{ Name: "LibraryCardNumber", Regex: "BIB-\\d{8}" }] },
  Statement: [
    {
      DataIdentifier: ["arn:aws:dataprotection::aws:data-identifier/EmailAddress", "LibraryCardNumber"],
      Operation: { Audit: { FindingsDestination: {} } },
    },
    {
      DataIdentifier: ["arn:aws:dataprotection::aws:data-identifier/EmailAddress", "LibraryCardNumber"],
      Operation: { Deidentify: { MaskConfig: {} } },
    },
  ],
});

test("a valid policy returns no errors", () => {
  assert.deepEqual(validatePolicy(valid()), []);
});

test("different identifier lists are detected", () => {
  const p = valid();
  p.Statement![1].DataIdentifier = ["LibraryCardNumber"];
  assert.match(validatePolicy(p).join(), /must match exactly/);
});

test("a MaskConfig with options is rejected", () => {
  const p = valid();
  p.Statement![1].Operation.Deidentify = { MaskConfig: { MaskWithCharacter: "#" } };
  assert.match(validatePolicy(p).join(), /empty "MaskConfig"/);
});

test("undefined custom identifiers are detected", () => {
  const p = valid();
  p.Statement![0].DataIdentifier.push("MemberId");
  p.Statement![1].DataIdentifier.push("MemberId");
  assert.match(validatePolicy(p).join(), /MemberId/);
});

test("regexes that are too long are detected", () => {
  const p = valid();
  p.Configuration!.CustomDataIdentifier![0].Regex = "A".repeat(201);
  assert.match(validatePolicy(p).join(), /longer than 200/);
});

test("the policy in serverless.yml is valid and finds card and IBAN", () => {
  const policy = loadPolicy("serverless.yml");
  assert.deepEqual(validatePolicy(policy), []);
  const hits = matchSamples(policy, ["Card BIB-20251234", "IBAN DE89 3704 0044 0532 0130 00", "Hello"]);
  assert.deepEqual(hits.LibraryCardNumber, ["Card BIB-20251234"]);
  assert.deepEqual(hits.IbanDe, ["IBAN DE89 3704 0044 0532 0130 00"]);
});
