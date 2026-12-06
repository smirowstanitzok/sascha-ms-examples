// cdk/bin/app.ts
import { App } from 'aws-cdk-lib';
import { LibraryMediaStack } from '../lib/library-media-stack.ts';

const app = new App();
new LibraryMediaStack(app, 'LibraryMediaStack', { env: { region: 'eu-central-1' } });
