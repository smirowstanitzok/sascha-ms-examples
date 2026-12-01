// cdk/bin/app.ts
import { App } from 'aws-cdk-lib';
import { PhotoStorageStack } from '../lib/photo-storage-stack.ts';

const app = new App();
new PhotoStorageStack(app, 'BikeRentalPhotoStorage', { env: { region: 'eu-central-1' } });
