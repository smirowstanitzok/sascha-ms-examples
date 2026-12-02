// bin/app.ts
import { App } from "aws-cdk-lib";
import { BikeRentalLockStack } from "../lib/lock-stack";

const app = new App();
new BikeRentalLockStack(app, "BikeRentalLockStack");
