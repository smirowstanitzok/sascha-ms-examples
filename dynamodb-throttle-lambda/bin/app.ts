// bin/app.ts
import { App } from 'aws-cdk-lib';
import { BakeryThrottleStack } from '../lib/throttle-stack.js';

const app = new App();
new BakeryThrottleStack(app, 'BakeryThrottleStack');
