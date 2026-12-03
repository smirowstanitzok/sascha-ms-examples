// test/check-template.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTemplate } from "../src/check-template.js";

const template = {
  Resources: {
    LoanFunction: { Type: "AWS::Lambda::Function", Properties: { Runtime: "nodejs22.x" } },
    ReturnFunction: { Type: "AWS::Lambda::Function", Properties: { Runtime: "nodejs24.x" } },
    ImageFunction: { Type: "AWS::Lambda::Function", Properties: { PackageType: "Image" } },
    Table: { Type: "AWS::DynamoDB::Table", Properties: {} },
  },
};

test("reports only functions with a near expiry date", () => {
  const findings = checkTemplate("stack.json", template, new Date("2026-12-03T00:00:00Z"));
  assert.equal(findings.length, 1);
  assert.equal(findings[0].logicalId, "LoanFunction");
  assert.equal(findings[0].status, "soon");
});

test("with a shorter window everything is green", () => {
  const findings = checkTemplate("stack.json", template, new Date("2026-12-03T00:00:00Z"), 90);
  assert.equal(findings.length, 0);
});
