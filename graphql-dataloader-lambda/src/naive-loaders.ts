// src/naive-loaders.ts
// For comparison only: one GetItem per field – this is the N+1 problem.
import { GetCommand } from "@aws-sdk/lib-dynamodb";
import type { DocClient } from "./batch-get";
import type { Book, Member, TableNames } from "./model";

export function createNaiveLoaders(client: DocClient, tables: TableNames) {
  return {
    books: {
      load: async (bookId: string) =>
        ((await client.send(new GetCommand({ TableName: tables.books, Key: { bookId } }))).Item as Book) ?? null,
    },
    members: {
      load: async (memberId: string) =>
        ((await client.send(new GetCommand({ TableName: tables.members, Key: { memberId } }))).Item as Member) ?? null,
    },
  };
}
