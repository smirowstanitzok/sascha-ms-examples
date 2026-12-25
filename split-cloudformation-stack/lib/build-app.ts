// lib/build-app.ts
import { App } from 'aws-cdk-lib';
import { AppStack, DataStack, MonolithStack } from './stacks.js';

export type Phase = 'before' | 'after';

export function buildApp(phase: Phase, app = new App()) {
  if (phase === 'before') {
    new MonolithStack(app, 'BikeRental');
    return app;
  }
  const data = new DataStack(app, 'BikeRentalData');
  // The existing stack keeps its name and only hands over the data.
  new AppStack(app, 'BikeRental', {
    bikes: data.bikes,
    receipts: data.receipts,
  });
  return app;
}
