// bin/app.ts
import { App } from 'aws-cdk-lib';
import { RentalReportStack } from '../lib/report-stack.ts';

const app = new App();
new RentalReportStack(app, 'RentalReportStack');
