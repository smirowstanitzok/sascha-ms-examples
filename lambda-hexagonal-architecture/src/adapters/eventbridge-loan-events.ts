// src/adapters/eventbridge-loan-events.ts
// Driven adapter: fulfils LoanEvents with EventBridge
import { PutEventsCommand, type EventBridgeClient } from '@aws-sdk/client-eventbridge';
import type { Loan } from '../domain/loan.ts';
import type { LoanEvents } from '../application/ports.ts';

export class EventBridgeLoanEvents implements LoanEvents {
  constructor(
    private readonly client: EventBridgeClient,
    private readonly busName: string,
  ) {}

  async loanExtended(loan: Loan): Promise<void> {
    const res = await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: this.busName,
            Source: 'library.loans',
            DetailType: 'LoanExtended',
            Detail: JSON.stringify({
              loanId: loan.loanId,
              memberId: loan.memberId,
              dueDate: loan.dueDate,
            }),
          },
        ],
      }),
    );
    if (res.FailedEntryCount) {
      throw new Error(`Event could not be sent: ${res.Entries?.[0]?.ErrorCode}`);
    }
  }
}
