// bin/app.ts
import { App } from 'aws-cdk-lib';
import { QuoteApiStack } from '../lib/quote-api-stack';

const app = new App();
new QuoteApiStack(app, 'BikeQuoteApi');
