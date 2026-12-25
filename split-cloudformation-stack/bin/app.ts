// bin/app.ts
import { App } from 'aws-cdk-lib';
import { buildApp, type Phase } from '../lib/build-app.js';

// Choose the phase via context, e.g. cdk deploy -c phase=before
const app = new App();
const phase: Phase = app.node.tryGetContext('phase') === 'before' ? 'before' : 'after';
buildApp(phase, app);
app.synth();
