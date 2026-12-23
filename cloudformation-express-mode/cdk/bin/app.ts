// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BikeRentalStack } from '../lib/bike-rental-stack';

const app = new App();
const stage = app.node.tryGetContext('stage') ?? 'dev';

new BikeRentalStack(app, `bike-rental-${stage}`, { stage });
