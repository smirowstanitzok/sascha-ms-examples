// src/aws.ts
import {
  CloudFormationClient,
  SetAliasCommand,
  paginateListStacks,
  type StackStatus,
} from "@aws-sdk/client-cloudformation";
import type { Action, StackInfo } from "./plan.js";

// Every status except DELETE_COMPLETE: deleted stacks no longer have an alias
const ACTIVE: StackStatus[] = [
  "CREATE_COMPLETE", "CREATE_FAILED", "CREATE_IN_PROGRESS",
  "ROLLBACK_COMPLETE", "ROLLBACK_FAILED", "ROLLBACK_IN_PROGRESS",
  "UPDATE_COMPLETE", "UPDATE_IN_PROGRESS", "UPDATE_COMPLETE_CLEANUP_IN_PROGRESS",
  "UPDATE_ROLLBACK_COMPLETE", "UPDATE_ROLLBACK_FAILED", "UPDATE_ROLLBACK_IN_PROGRESS",
  "UPDATE_ROLLBACK_COMPLETE_CLEANUP_IN_PROGRESS", "UPDATE_FAILED",
  "DELETE_FAILED", "DELETE_IN_PROGRESS",
  "REVIEW_IN_PROGRESS", "IMPORT_COMPLETE", "IMPORT_IN_PROGRESS",
  "IMPORT_ROLLBACK_COMPLETE", "IMPORT_ROLLBACK_FAILED", "IMPORT_ROLLBACK_IN_PROGRESS",
];

export async function listStacks(client: CloudFormationClient): Promise<StackInfo[]> {
  const stacks: StackInfo[] = [];
  for await (const page of paginateListStacks({ client }, { StackStatusFilter: ACTIVE })) {
    for (const s of page.StackSummaries ?? []) {
      if (s.StackName) stacks.push({ name: s.StackName, alias: s.AliasName });
    }
  }
  return stacks;
}

export async function applyActions(
  client: CloudFormationClient,
  actions: Action[],
): Promise<string[]> {
  const done: string[] = [];
  for (const a of actions) {
    if (a.type !== "set") continue;
    await client.send(new SetAliasCommand({ StackName: a.stack, AliasName: a.alias }));
    done.push(`${a.stack} -> ${a.alias}`);
  }
  return done;
}
