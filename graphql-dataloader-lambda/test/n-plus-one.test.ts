// test/n-plus-one.test.ts
import { graphql } from "graphql";
import { describe, expect, it } from "vitest";
import { batchGetByKey } from "../src/batch-get";
import { createLoaders } from "../src/loaders";
import { createNaiveLoaders } from "../src/naive-loaders";
import { schema } from "../src/schema";
import { createFakeClient, tables } from "./fake-client";

const query = /* GraphQL */ `
  query {
    loansByBranch(branchId: "north") {
      loanId
      dueDate
      book { title }
      member { name }
    }
  }
`;

describe("N+1 problem", () => {
  it("naive resolvers send one GetItem per book and per member", async () => {
    const { client, calls } = createFakeClient();
    const result = await graphql({
      schema,
      source: query,
      contextValue: { client, tables, loaders: createNaiveLoaders(client, tables) },
    });

    expect(result.errors).toBeUndefined();
    expect(calls.query).toBe(1);
    expect(calls.get).toBe(40); // 20 loans × (book + member)
  });

  it("DataLoader bundles everything into one BatchGetItem per table", async () => {
    const { client, calls } = createFakeClient();
    const result = await graphql({
      schema,
      source: query,
      contextValue: { client, tables, loaders: createLoaders(client, tables) },
    });

    expect(result.errors).toBeUndefined();
    expect(calls.get).toBe(0);
    expect(calls.batchGet).toBe(2);
    expect(calls.batchSizes.sort()).toEqual([10, 4]); // duplicates are removed
    const loans = (result.data as any).loansByBranch;
    expect(loans).toHaveLength(20);
    expect(loans[0]).toMatchObject({ loanId: "l1", book: { title: "Book 1" }, member: { name: "Member 1" } });
    expect(loans[11]).toMatchObject({ book: { title: "Book 2" }, member: { name: "Member 4" } });
  });
});

describe("batch loading details", () => {
  it("keeps the order of the keys and returns null for missing items", async () => {
    const { client } = createFakeClient();
    const loaders = createLoaders(client, tables);
    const books = await loaders.books.loadMany(["b3", "unknown", "b1"]);
    expect(books.map((b) => (b && !(b instanceof Error) ? b.bookId : null))).toEqual(["b3", null, "b1"]);
  });

  it("retries UnprocessedKeys until everything is loaded", async () => {
    const { client, calls } = createFakeClient({ unprocessedOnFirstBatch: 3 });
    const found = await batchGetByKey(client, "Books", "bookId", ["b1", "b2", "b3", "b4", "b5"]);
    expect(found.size).toBe(5);
    expect(calls.batchGet).toBe(2);
    expect(calls.batchSizes).toEqual([5, 3]);
  });

  it("splits more than 100 keys into several calls", async () => {
    const { client, calls, data } = createFakeClient();
    for (let i = 11; i <= 250; i++) data.Books.set(`b${i}`, { bookId: `b${i}`, title: `Book ${i}` });
    const loaders = createLoaders(client, tables);
    const ids = Array.from({ length: 250 }, (_, i) => `b${i + 1}`);
    const books = await Promise.all(ids.map((id) => loaders.books.load(id)));
    expect(books.every((b) => b !== null)).toBe(true);
    expect(calls.batchSizes).toEqual([100, 100, 50]);
  });

  it("serves a repeated key from the per-request cache", async () => {
    const { client, calls } = createFakeClient();
    const loaders = createLoaders(client, tables);
    await loaders.books.load("b1");
    await loaders.books.load("b1");
    expect(calls.batchGet).toBe(1);

    const nextRequest = createLoaders(client, tables); // new request, empty cache
    await nextRequest.books.load("b1");
    expect(calls.batchGet).toBe(2);
  });
});
