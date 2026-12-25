// infra/app.ts
import { App, Stack } from 'aws-cdk-lib';
import { Runtime, Architecture } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';

const app = new App();
const stack = new Stack(app, 'BookstoreApi', { env: { region: 'eu-central-1' } });

new NodejsFunction(stack, 'GetBook', {
  entry: 'src/handlers/get-book.ts',
  handler: 'handler',
  runtime: Runtime.NODEJS_24_X,
  architecture: Architecture.ARM_64,
  environment: { BOOK_TABLE: 'bookstore-books-dev' },
  bundling: {
    format: OutputFormat.ESM,
    sourceMap: true,
  },
});
