// src/tools.ts
import type { Tool } from "@aws-sdk/client-bedrock-runtime";

// Fictional catalog of a public library
type Book = { isbn: string; title: string; author: string; available: number };

const CATALOG: Book[] = [
  { isbn: "978-3-0001", title: "Serverless in Practice", author: "M. Lindner", available: 2 },
  { isbn: "978-3-0002", title: "Thinking Event-Driven", author: "A. Ruhland", available: 0 },
  { isbn: "978-3-0003", title: "TypeScript for Beginners", author: "K. Brandt", available: 1 },
];

const holds = new Map<string, string[]>();

// One tool = description for the model + function for your code
type ToolHandler = (input: Record<string, unknown>) => Promise<unknown>;

export const toolSpecs: Tool[] = [
  {
    toolSpec: {
      name: "search_books",
      description:
        "Searches the public library catalog by title or author. Use this tool before you make any statement about the collection.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            query: { type: "string", description: "Search term, e.g. \"serverless\"" },
          },
          required: ["query"],
        },
      },
    },
  },
  {
    toolSpec: {
      name: "place_hold",
      description:
        "Places a hold on a book for a reader. Only call it when the person explicitly asks for it.",
      inputSchema: {
        json: {
          type: "object",
          properties: {
            isbn: { type: "string", description: "ISBN from search_books" },
            readerId: { type: "string", description: "Library card number, e.g. \"L-1042\"" },
          },
          required: ["isbn", "readerId"],
        },
      },
    },
  },
];

export const toolHandlers: Record<string, ToolHandler> = {
  async search_books(input) {
    const query = String(input.query ?? "").toLowerCase();
    if (query.length < 2) throw new Error("query needs at least 2 characters");
    return CATALOG.filter(
      (b) => b.title.toLowerCase().includes(query) || b.author.toLowerCase().includes(query),
    );
  },
  async place_hold(input) {
    const isbn = String(input.isbn ?? "");
    const readerId = String(input.readerId ?? "");
    if (!/^L-\d{4}$/.test(readerId)) throw new Error("readerId has the format L-1234");
    const book = CATALOG.find((b) => b.isbn === isbn);
    if (!book) throw new Error(`Unknown ISBN ${isbn}, use search_books first`);
    const list = holds.get(isbn) ?? [];
    list.push(readerId);
    holds.set(isbn, list);
    return { isbn, readerId, position: list.length };
  },
};
