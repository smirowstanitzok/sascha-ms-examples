// test/fake-client.ts
import { BatchGetCommand, GetCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { DocClient } from "../src/batch-get";
import type { TableNames } from "../src/model";

export const tables: TableNames = { books: "Books", members: "Members", loans: "Loans" };

/** In-memory stand-in for DynamoDB that counts every call. */
export function createFakeClient(options: { unprocessedOnFirstBatch?: number } = {}) {
  const data: Record<string, Map<string, Record<string, unknown>>> = {
    Books: new Map(),
    Members: new Map(),
    Loans: new Map(),
  };
  const calls = { get: 0, batchGet: 0, query: 0, batchSizes: [] as number[] };
  let unprocessedLeft = options.unprocessedOnFirstBatch ?? 0;

  // Fictional library: 20 loans, 4 members, 10 books (several loans share a book)
  for (let b = 1; b <= 10; b++) {
    data.Books.set(`b${b}`, { bookId: `b${b}`, title: `Book ${b}`, author: `Author ${b}` });
  }
  for (let m = 1; m <= 4; m++) data.Members.set(`m${m}`, { memberId: `m${m}`, name: `Member ${m}` });
  for (let l = 1; l <= 20; l++) {
    data.Loans.set(`l${l}`, {
      branchId: "north",
      loanId: `l${l}`,
      bookId: `b${((l - 1) % 10) + 1}`,
      memberId: `m${((l - 1) % 4) + 1}`,
      dueDate: "2027-01-15",
    });
  }

  const send = async (command: unknown): Promise<any> => {
    if (command instanceof QueryCommand) {
      calls.query++;
      const branchId = command.input.ExpressionAttributeValues?.[":b"];
      return { Items: [...data.Loans.values()].filter((l) => l.branchId === branchId) };
    }
    if (command instanceof GetCommand) {
      calls.get++;
      const [value] = Object.values(command.input.Key ?? {});
      return { Item: data[command.input.TableName!].get(String(value)) };
    }
    if (command instanceof BatchGetCommand) {
      calls.batchGet++;
      const [[table, request]] = Object.entries(command.input.RequestItems ?? {});
      const keys = request.Keys ?? [];
      calls.batchSizes.push(keys.length);
      // optionally simulate throttling: hold back some keys as UnprocessedKeys
      const holdBack = Math.min(unprocessedLeft, keys.length);
      unprocessedLeft -= holdBack;
      const served = keys.slice(holdBack);
      const items = served
        .map((key) => data[table].get(String(Object.values(key)[0])))
        .filter(Boolean)
        .reverse(); // DynamoDB does not guarantee the order of the response
      return {
        Responses: { [table]: items },
        UnprocessedKeys: holdBack ? { [table]: { Keys: keys.slice(0, holdBack) } } : {},
      };
    }
    throw new Error("unexpected command");
  };

  return { client: { send } as unknown as DocClient, calls, data };
}
