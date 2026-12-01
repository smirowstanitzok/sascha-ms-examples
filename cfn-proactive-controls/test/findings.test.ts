// test/findings.test.ts
import { describe, expect, it } from "vitest";
import { extractFindings, formatFinding, shouldBlock } from "../src/findings.ts";

const tableFinding = {
  ValidationName: "AWS::Controls::DynamoDBTableInUseRemoved",
  ValidationFailureMode: "WARN" as const,
  ValidationStatus: "FAILED" as const,
  ValidationStatusReason: "Removing DynamoDB table RentalsTable deletes the table and its data.",
};

describe("extractFindings", () => {
  it("returns only failed AWS controls", () => {
    const findings = extractFindings([
      tableFinding,
      { ValidationName: "AWS::Controls::IAMRoleInUseRemoved", ValidationStatus: "SKIPPED" },
      { ValidationName: "MyCompany::Custom::Hook", ValidationStatus: "FAILED" },
      { LogicalResourceId: "RentalsTable", ResourceStatus: "UPDATE_IN_PROGRESS" },
    ]);
    expect(findings).toHaveLength(1);
    expect(findings[0].control).toBe("AWS::Controls::DynamoDBTableInUseRemoved");
  });

  it("keeps the FAIL mode", () => {
    const [f] = extractFindings([{ ...tableFinding, ValidationFailureMode: "FAIL" }]);
    expect(f.mode).toBe("FAIL");
  });
});

describe("shouldBlock", () => {
  const warn = extractFindings([tableFinding]);

  it("lets WARN pass without --strict", () => {
    expect(shouldBlock(warn, false)).toBe(false);
  });

  it("stops WARN with --strict", () => {
    expect(shouldBlock(warn, true)).toBe(true);
  });

  it("never stops without findings", () => {
    expect(shouldBlock([], true)).toBe(false);
  });
});

describe("formatFinding", () => {
  it("shortens the type name", () => {
    expect(formatFinding(extractFindings([tableFinding])[0])).toMatch(/^\[WARN\] DynamoDBTableInUseRemoved: Removing/);
  });
});
