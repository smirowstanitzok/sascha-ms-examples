// src/fragment-work.ts
import {
  Kind,
  MaxFragmentReuseRule,
  validate,
  type DocumentNode,
  type GraphQLSchema,
} from 'graphql';

export const DEFAULT_LIMIT = 50_000;

// Validates a single operation with only the new rule and a test limit.
function passesLimit(schema: GraphQLSchema, operation: DocumentNode, limit: number): boolean {
  const errors = validate(schema, operation, [MaxFragmentReuseRule], {
    maxFragmentReuseWork: limit,
  });
  return errors.length === 0;
}

// Uses binary search to find how many units an operation consumes.
// Returns null if it exceeds even the search limit.
export function measureFragmentWork(
  schema: GraphQLSchema,
  operation: DocumentNode,
  searchLimit = DEFAULT_LIMIT * 20,
): number | null {
  if (!passesLimit(schema, operation, searchLimit)) return null;
  let low = 0;
  let high = searchLimit;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (passesLimit(schema, operation, mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

// Splits a document with several operations into single documents
// (each operation plus all fragments) so each one is measured on its own.
export function splitOperations(document: DocumentNode): Array<{ name: string; document: DocumentNode }> {
  const fragments = document.definitions.filter((d) => d.kind === Kind.FRAGMENT_DEFINITION);
  return document.definitions
    .filter((d) => d.kind === Kind.OPERATION_DEFINITION)
    .map((op, index) => ({
      name: op.name?.value ?? `anonymous-${index + 1}`,
      document: { kind: Kind.DOCUMENT, definitions: [op, ...fragments] },
    }));
}
