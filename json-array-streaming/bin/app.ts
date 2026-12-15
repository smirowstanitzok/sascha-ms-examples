// bin/app.ts
import { App } from 'aws-cdk-lib';
import { JsonImportStack } from '../lib/json-import-stack.ts';

const app = new App();
new JsonImportStack(app, 'TicketJsonImport');
