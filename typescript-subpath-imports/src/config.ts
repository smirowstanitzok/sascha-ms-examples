// src/config.ts
export const config = {
  tableName: process.env.BOOK_TABLE ?? 'bookstore-books-local',
  currency: 'EUR',
} as const;
