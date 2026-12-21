// cdk/app.ts
import { App } from 'aws-cdk-lib';
import { ProfilesStack } from './profiles-stack';

const app = new App();
new ProfilesStack(app, 'RadwerkProfiles', { env: { account: '111122223333', region: 'eu-central-1' } });
app.synth();
