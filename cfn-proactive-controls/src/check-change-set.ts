// src/check-change-set.ts
import {
  CloudFormationClient,
  DescribeChangeSetCommand,
  DescribeEventsCommand,
  type OperationEvent,
} from "@aws-sdk/client-cloudformation";
import { extractFindings, formatFinding, shouldBlock } from "./findings.ts";

const [stackName, changeSetName, flag] = process.argv.slice(2);
if (!stackName || !changeSetName) {
  console.error("Usage: check-change-set <stack> <change-set> [--strict]");
  process.exit(2);
}

const cfn = new CloudFormationClient({});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Wait until CloudFormation has finished checking the change set
async function waitForChangeSet(): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const cs = await cfn.send(
      new DescribeChangeSetCommand({ StackName: stackName, ChangeSetName: changeSetName }),
    );
    if (cs.Status === "CREATE_COMPLETE" || cs.Status === "FAILED") {
      return `${cs.Status} ${cs.StatusReason ?? ""}`.trim();
    }
    await sleep(5000);
  }
  throw new Error("Change set is still not ready after 5 minutes");
}

async function loadEvents(): Promise<OperationEvent[]> {
  const events: OperationEvent[] = [];
  let NextToken: string | undefined;
  do {
    const page = await cfn.send(
      new DescribeEventsCommand({ StackName: stackName, ChangeSetName: changeSetName, NextToken }),
    );
    events.push(...(page.OperationEvents ?? []));
    NextToken = page.NextToken;
  } while (NextToken);
  return events;
}

const status = await waitForChangeSet();
const findings = extractFindings(await loadEvents());

console.log(`Change set: ${status}`);
if (findings.length === 0) {
  console.log("No findings from proactive controls.");
} else {
  findings.forEach((f) => console.log(formatFinding(f)));
}

if (shouldBlock(findings, flag === "--strict")) {
  console.error("Stopped: please have a human review the change set.");
  process.exit(1);
}
