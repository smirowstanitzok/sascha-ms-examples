// bin/app.ts
import { App } from 'aws-cdk-lib';
import { LibraryLoansStack } from '../lib/library-stack.js';

const app = new App();
new LibraryLoansStack(app, 'LibraryLoansStack');
