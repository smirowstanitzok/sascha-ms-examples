// cdk/bin/app.ts
import { App } from 'aws-cdk-lib';
import { BikeRentalStack } from '../lib/bike-rental-stack.ts';

const app = new App();
new BikeRentalStack(app, 'BikeRentalQuote', { env: { region: 'eu-central-1' } });
