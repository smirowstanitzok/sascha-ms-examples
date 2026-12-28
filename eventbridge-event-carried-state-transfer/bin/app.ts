// bin/app.ts
import { App } from 'aws-cdk-lib';
import { TicketshopStack } from '../lib/ticketshop-stack.js';

const app = new App();
new TicketshopStack(app, 'TicketshopEcstStack');
