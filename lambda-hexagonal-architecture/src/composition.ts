// src/composition.ts
// The wiring: the only place that knows which adapter is plugged into which port.
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { ExtendLoanUseCase } from './application/extend-loan.ts';
import { DynamoDbLoanRepository } from './adapters/dynamodb-loan-repository.ts';
import { EventBridgeLoanEvents } from './adapters/eventbridge-loan-events.ts';
import { SystemClock } from './adapters/system-clock.ts';

const requireEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Environment variable ${name} is missing`);
  return value;
};

export function buildExtendLoanUseCase(): ExtendLoanUseCase {
  const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  return new ExtendLoanUseCase(
    new DynamoDbLoanRepository(db, requireEnv('LOANS_TABLE')),
    new EventBridgeLoanEvents(new EventBridgeClient({}), requireEnv('EVENT_BUS')),
    new SystemClock(),
  );
}
