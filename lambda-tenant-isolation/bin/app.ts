// bin/app.ts
import { App } from "aws-cdk-lib";
import { ClubReportStack } from "../lib/club-stack";

const app = new App();
new ClubReportStack(app, "ClubReportStack", { env: { region: process.env.CDK_DEFAULT_REGION ?? "eu-central-1" } });
