// test/aws.test.ts
import { beforeEach, describe, expect, it } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import {
  CloudFormationClient,
  ListStacksCommand,
  SetAliasCommand,
} from "@aws-sdk/client-cloudformation";
import { applyActions, listStacks } from "../src/aws.js";

const cfn = mockClient(CloudFormationClient);
const client = new CloudFormationClient({ region: "eu-central-1" });

beforeEach(() => cfn.reset());

describe("listStacks", () => {
  it("reads all pages and keeps the alias", async () => {
    cfn
      .on(ListStacksCommand)
      .resolvesOnce({
        StackSummaries: [{ StackName: "test-rental-final", StackStatus: "UPDATE_COMPLETE", CreationTime: new Date() }],
        NextToken: "page-2",
      })
      .resolvesOnce({
        StackSummaries: [{ StackName: "poc-bookings-db", AliasName: "prod-euc1-bookings-db", StackStatus: "CREATE_COMPLETE", CreationTime: new Date() }],
      });

    expect(await listStacks(client)).toEqual([
      { name: "test-rental-final", alias: undefined },
      { name: "poc-bookings-db", alias: "prod-euc1-bookings-db" },
    ]);
  });
});

describe("applyActions", () => {
  it("calls SetAlias only for planned aliases", async () => {
    cfn.on(SetAliasCommand).resolves({});
    const done = await applyActions(client, [
      { type: "set", stack: "test-rental-final", alias: "prod-euc1-rental" },
      { type: "skip", stack: "poc-bookings-db", alias: "prod-euc1-bookings-db", reason: "Alias is already set" },
    ]);

    expect(done).toEqual(["test-rental-final -> prod-euc1-rental"]);
    const calls = cfn.commandCalls(SetAliasCommand);
    expect(calls).toHaveLength(1);
    expect(calls[0].args[0].input).toEqual({ StackName: "test-rental-final", AliasName: "prod-euc1-rental" });
  });
});
