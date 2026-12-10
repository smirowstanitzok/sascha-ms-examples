// bin/app.ts
import { App } from "aws-cdk-lib";
import { ContractArchiveStack } from "../lib/contract-archive-stack.js";

const app = new App();
const lockMode = app.node.tryGetContext("lockMode") ?? "GOVERNANCE";
const holdDays = Number(app.node.tryGetContext("holdDays") ?? 1);

if (lockMode !== "GOVERNANCE" && lockMode !== "COMPLIANCE") {
  throw new Error(`lockMode must be GOVERNANCE or COMPLIANCE, but is "${lockMode}"`);
}

new ContractArchiveStack(app, "ContractArchiveStack", { lockMode, holdDays });
