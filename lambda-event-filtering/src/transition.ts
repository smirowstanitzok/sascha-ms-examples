// src/transition.ts
// Second line of defense inside the function: checks the same rule as the filter.
import type { AttributeValue, DynamoDBRecord } from 'aws-lambda';

type Image = { [key: string]: AttributeValue } | undefined;

const readStatus = (image: Image): string | undefined => image?.status?.S;

export function isTransitionTo(record: DynamoDBRecord, target: string): boolean {
  const before = readStatus(record.dynamodb?.OldImage);
  const after = readStatus(record.dynamodb?.NewImage);
  if (record.eventName === 'INSERT') return after === target;
  if (record.eventName === 'MODIFY') return after === target && before !== target;
  return false;
}
