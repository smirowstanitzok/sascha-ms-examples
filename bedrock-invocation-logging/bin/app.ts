// bin/app.ts
import { App } from 'aws-cdk-lib';
import { InvocationLoggingStack } from '../lib/invocation-logging-stack.js';

const app = new App();

new InvocationLoggingStack(app, 'LibraryAiLogging', {
  // Only turn on text data (prompts and answers) on purpose
  logTextData: app.node.tryGetContext('logTextData') === 'true',
  retentionDays: 30,
});
