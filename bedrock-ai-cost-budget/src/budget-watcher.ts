// src/budget-watcher.ts
// Invoked by SNS as soon as AWS Budgets reports an alert for the AI budget.
import type { SNSEvent } from 'aws-lambda';
import { handleAlert } from './mode';
import { loadState, saveState } from './state-store';

const PARAMETER_NAME = process.env.AI_MODE_PARAMETER ?? '';

export async function handler(event: SNSEvent): Promise<void> {
  for (const record of event.Records) {
    const { MessageId, Subject, Message } = record.Sns;
    const state = await loadState(PARAMETER_NAME);
    const result = handleAlert(state, MessageId, new Date());

    if (result.state.lastMessageId !== state.lastMessageId) {
      await saveState(PARAMETER_NAME, result.state);
    }

    console.log(
      JSON.stringify({
        message: 'Budget alert processed',
        subject: Subject,
        before: state.mode,
        after: result.state.mode,
        changed: result.changed,
        excerpt: Message.slice(0, 200),
      }),
    );
  }
}
