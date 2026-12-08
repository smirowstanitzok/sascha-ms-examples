// bin/app.ts
import { App } from 'aws-cdk-lib';
import { RentalReturnStack } from '../lib/rental-stack.ts';

new RentalReturnStack(new App(), 'RentalReturnStack');
