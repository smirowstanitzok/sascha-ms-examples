// bin/app.ts
import { App } from 'aws-cdk-lib';
import { LibraryStack } from '../lib/library-stack';

const app = new App();
// The preview is available in Ireland, among others, but not in Frankfurt.
new LibraryStack(app, 'LibraryAthenaDuckdb', { env: { region: 'eu-west-1' } });
