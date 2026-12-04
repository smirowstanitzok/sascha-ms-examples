// bin/app.ts
import { App } from "aws-cdk-lib";
import { BookstoreEventsStack } from "../lib/bookstore-events-stack.js";

const app = new App();
new BookstoreEventsStack(app, "BookstoreEvents", {
  env: { region: process.env.CDK_DEFAULT_REGION ?? "eu-central-1" },
});
