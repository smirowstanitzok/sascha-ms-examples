// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BookshopStack } from '../lib/bookshop-stack.ts';

const app = new App();
new BookshopStack(app, 'BookshopRuntimeDemo');
