// src/status-filter.ts
// Builds Lambda filter patterns that only let a DynamoDB stream record through
// when the "status" attribute has just changed to the target value.

export type FilterPattern = Record<string, unknown>;

export function statusChangedTo(targetStatus: string): FilterPattern[] {
  return [
    // Case 1: a new item is created directly with the target status
    {
      eventName: ['INSERT'],
      dynamodb: { NewImage: { status: { S: [targetStatus] } } },
    },
    // Case 2: an existing item switches to the target status
    {
      eventName: ['MODIFY'],
      dynamodb: {
        NewImage: { status: { S: [targetStatus] } },
        OldImage: { status: { S: [{ 'anything-but': [targetStatus] }] } },
      },
    },
  ];
}

// Format for the AWS API, CloudFormation and the AWS CLI:
// each pattern is a JSON string under "Pattern"
export function toFilterCriteria(patterns: FilterPattern[]) {
  return { Filters: patterns.map((p) => ({ Pattern: JSON.stringify(p) })) };
}
