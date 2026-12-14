// src/catalog.ts
// Simple handler for the fictional bookshop: returns a short list of books.
export const handler = async () => {
  const books = [
    { isbn: '978-3-000-00001-1', title: 'Serverless for Beginners' },
    { isbn: '978-3-000-00002-8', title: 'Events Instead of Polling' },
  ];
  return {
    statusCode: 200,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ books, node: process.version }),
  };
};
