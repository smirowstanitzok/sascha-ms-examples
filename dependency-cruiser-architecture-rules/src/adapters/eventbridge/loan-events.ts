// src/adapters/eventbridge/loan-events.ts
// Driven adapter: publishes extensions to EventBridge
import { PutEventsCommand, type EventBridgeClient } from '@aws-sdk/client-eventbridge';
import type { Loan } from '../../domain/loan.ts';
import type { LoanEvents } from '../../application/ports.ts';

export class EventBridgeLoanEvents implements LoanEvents {
  constructor(
    private readonly client: EventBridgeClient,
    private readonly busName: string,
  ) {}

  async loanExtended(loan: Loan): Promise<void> {
    await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: this.busName,
            Source: 'citylibrary.loans',
            DetailType: 'LoanExtended',
            Detail: JSON.stringify({ loanId: loan.loanId, dueDate: loan.dueDate }),
          },
        ],
      }),
    );
  }
}
