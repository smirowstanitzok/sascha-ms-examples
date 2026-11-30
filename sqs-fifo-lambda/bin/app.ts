// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BikeEventsStack } from '../lib/bike-events-stack.ts';

const app = new App();
new BikeEventsStack(app, 'BikeEventsFifoStack');
