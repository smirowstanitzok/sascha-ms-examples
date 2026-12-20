// bin/app.ts
import { App } from "aws-cdk-lib";
import { LibraryAgentStack } from "../lib/library-agent-stack";

const app = new App();
new LibraryAgentStack(app, "LibraryAgentStack", {
  env: { region: process.env.CDK_DEFAULT_REGION ?? "eu-central-1", account: process.env.CDK_DEFAULT_ACCOUNT },
});
