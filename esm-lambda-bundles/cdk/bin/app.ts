// cdk/bin/app.ts
import { App } from 'aws-cdk-lib';
import { BikePriceStack } from '../lib/bike-price-stack';

const app = new App();
new BikePriceStack(app, 'BikePriceStack');
