// bin/app.ts
import { App } from "aws-cdk-lib";
import { TicketLookupStack } from "../lib/ticket-lookup-stack.js";

const app = new App();
new TicketLookupStack(app, "TicketLookupStack");
