// src/loaders.ts
import DataLoader from "dataloader";
import { batchGetByKey, type DocClient } from "./batch-get";
import type { Book, Member, TableNames } from "./model";

export interface Loaders {
  books: DataLoader<string, Book | null>;
  members: DataLoader<string, Member | null>;
}

/**
 * Creates fresh loaders. Call this once PER REQUEST, never at module level:
 * the DataLoader cache would otherwise survive across invocations and users.
 */
export function createLoaders(client: DocClient, tables: TableNames): Loaders {
  return {
    books: new DataLoader<string, Book | null>(
      async (ids) => {
        const byId = await batchGetByKey<Book & Record<string, unknown>>(client, tables.books, "bookId", ids);
        // same length, same order as ids – missing books become null
        return ids.map((id) => byId.get(id) ?? null);
      },
      { maxBatchSize: 100, name: "books" },
    ),
    members: new DataLoader<string, Member | null>(
      async (ids) => {
        const byId = await batchGetByKey<Member & Record<string, unknown>>(client, tables.members, "memberId", ids);
        return ids.map((id) => byId.get(id) ?? null);
      },
      { maxBatchSize: 100, name: "members" },
    ),
  };
}
