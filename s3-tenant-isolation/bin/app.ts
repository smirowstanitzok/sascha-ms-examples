// bin/app.ts
import { App } from 'aws-cdk-lib';
import { TenantFilesStack } from '../lib/tenant-files-stack';

const app = new App();
new TenantFilesStack(app, 'ClubFilesStack', {
  jwtIssuer: app.node.getContext('jwtIssuer'),
  jwtAudience: app.node.getContext('jwtAudience'),
  webOrigin: app.node.getContext('webOrigin'),
});
