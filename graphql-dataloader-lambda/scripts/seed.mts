// scripts/seed.mts
// Fills the three tables with a small fictional library.
// Run: BOOKS_TABLE=... MEMBERS_TABLE=... LOANS_TABLE=... node scripts/seed.mts
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { BatchWriteCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";

const { BOOKS_TABLE, MEMBERS_TABLE, LOANS_TABLE } = process.env;
if (!BOOKS_TABLE || !MEMBERS_TABLE || !LOANS_TABLE) {
  console.error("Please set BOOKS_TABLE, MEMBERS_TABLE and LOANS_TABLE.");
  process.exit(1);
}

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const books = Array.from({ length: 10 }, (_, i) => ({
  bookId: `b${i + 1}`,
  title: `Book ${i + 1}`,
  author: `Author ${i + 1}`,
}));
const members = Array.from({ length: 4 }, (_, i) => ({ memberId: `m${i + 1}`, name: `Member ${i + 1}` }));
const loans = Array.from({ length: 20 }, (_, i) => ({
  branchId: "north",
  loanId: `l${String(i + 1).padStart(2, "0")}`,
  bookId: `b${(i % 10) + 1}`,
  memberId: `m${(i % 4) + 1}`,
  dueDate: "2027-01-15",
}));

async function writeAll(table: string, items: Record<string, unknown>[]) {
  // BatchWriteItem accepts at most 25 items per call
  for (let i = 0; i < items.length; i += 25) {
    let pending = items.slice(i, i + 25).map((Item) => ({ PutRequest: { Item } }));
    while (pending.length > 0) {
      const result = await client.send(new BatchWriteCommand({ RequestItems: { [table]: pending } }));
      pending = (result.UnprocessedItems?.[table] ?? []) as typeof pending;
    }
  }
  console.log(`${table}: ${items.length} items written`);
}

await writeAll(BOOKS_TABLE, books);
await writeAll(MEMBERS_TABLE, members);
await writeAll(LOANS_TABLE, loans);
