// bin/app.ts
import { App } from 'aws-cdk-lib';
import { TicketshopStack } from '../lib/ticketshop-stack.js';

const app = new App();
const variant = app.node.tryGetContext('variant') === 'leaky' ? 'leaky' : 'fixed';
const heapSnapshotEvery = Number(app.node.tryGetContext('heapSnapshotEvery') ?? 0);

new TicketshopStack(app, 'TicketshopQuotes', { variant, heapSnapshotEvery });
