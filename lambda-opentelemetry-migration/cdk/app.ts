// cdk/app.ts
import { App } from 'aws-cdk-lib';
import { LoansStack } from './loans-stack.js';

const app = new App();
new LoansStack(app, 'LibraryLoansStack', { env: { region: 'eu-central-1' } });
