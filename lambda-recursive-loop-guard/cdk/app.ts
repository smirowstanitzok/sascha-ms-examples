// cdk/app.ts
import { App } from 'aws-cdk-lib';
import { CoversStack } from './covers-stack.ts';

const app = new App();
new CoversStack(app, 'LibraryCovers');
