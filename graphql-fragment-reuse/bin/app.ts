// bin/app.ts
import { App } from 'aws-cdk-lib';
import { LibraryApiStack } from '../lib/library-api-stack.js';

const app = new App();
new LibraryApiStack(app, 'LibraryApiStack');
