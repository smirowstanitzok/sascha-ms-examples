// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BookshopOrderStack } from '../lib/bookshop-order-stack.ts';

const app = new App();
new BookshopOrderStack(app, 'BookshopOrderStack');
