// src/fifo-batch.ts
import type { SQSBatchItemFailure, SQSRecord } from 'aws-lambda';

export interface FifoBatchOptions {
  // false: return everything after the first failure (strict, default)
  // true: stop only the affected message group, keep processing other groups
  continueOtherGroups?: boolean;
  onError?: (record: SQSRecord, error: unknown) => void;
}

export async function processFifoBatch(
  records: SQSRecord[],
  handleRecord: (record: SQSRecord) => Promise<void>,
  options: FifoBatchOptions = {},
): Promise<SQSBatchItemFailure[]> {
  const failures: SQSBatchItemFailure[] = [];
  const blockedGroups = new Set<string>();
  let stopAll = false;

  for (const record of records) {
    const groupId = record.attributes.MessageGroupId ?? '';

    // After a failure this group must not continue,
    // otherwise a later message overtakes the failed one.
    if (stopAll || blockedGroups.has(groupId)) {
      failures.push({ itemIdentifier: record.messageId });
      continue;
    }

    try {
      await handleRecord(record);
    } catch (error) {
      options.onError?.(record, error);
      failures.push({ itemIdentifier: record.messageId });
      if (options.continueOtherGroups) {
        blockedGroups.add(groupId);
      } else {
        stopAll = true;
      }
    }
  }

  return failures;
}
