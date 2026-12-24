// cdk/app.ts
import { App } from 'aws-cdk-lib';
import { SandboxScpStack } from './scp-stack.js';

const app = new App();
const sandboxOuId = app.node.tryGetContext('sandboxOuId') ?? process.env.SANDBOX_OU_ID;
if (!sandboxOuId) throw new Error('Please set sandboxOuId with -c sandboxOuId=ou-...');

new SandboxScpStack(app, 'SandboxScpBaseline', {
  sandboxOuId,
  env: { region: 'eu-central-1' },
});
