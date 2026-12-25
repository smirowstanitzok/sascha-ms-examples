// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BakeryApiStack } from '../lib/api-stack';
import { BakeryDataStack } from '../lib/data-stack';

const app = new App();
const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'eu-central-1' };

const data = new BakeryDataStack(app, 'BakeryData', { env });
new BakeryApiStack(app, 'BakeryApi', {
  env,
  ordersTable: data.ordersTable,
  receiptsBucket: data.receiptsBucket,
});
