// bin/app.ts
import { App } from 'aws-cdk-lib';
import { ModelSwitchStack } from '../lib/model-switch-stack.js';

const app = new App();
new ModelSwitchStack(app, 'ModelSwitchStack', {
  env: { region: process.env.CDK_DEFAULT_REGION ?? 'eu-central-1' },
});
