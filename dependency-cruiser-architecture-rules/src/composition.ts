// src/composition.ts
// Composition root: the only place that wires the use case to the adapters
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { ExtendLoanUseCase } from './application/extend-loan.ts';
import { DynamoDbLoanRepository } from './adapters/dynamodb/loan-repository.ts';
import { EventBridgeLoanEvents } from './adapters/eventbridge/loan-events.ts';
import { systemClock } from './adapters/clock/system-clock.ts';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const bus = new EventBridgeClient({});

export const extendLoanUseCase = new ExtendLoanUseCase(
  new DynamoDbLoanRepository(db, process.env.LOANS_TABLE ?? 'loans'),
  new EventBridgeLoanEvents(bus, process.env.EVENT_BUS ?? 'default'),
  systemClock,
);
