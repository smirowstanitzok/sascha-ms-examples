// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BlurbStack } from '../lib/blurb-stack.js';

const app = new App();
new BlurbStack(app, 'LibraryBlurbStack', {
  env: { region: 'eu-central-1' },
  inferenceProfileId: app.node.tryGetContext('inferenceProfileId') ?? 'eu.example-model-id',
});
