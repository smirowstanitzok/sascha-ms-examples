// src/app.ts
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { zValidator } from '@hono/zod-validator';
import * as z from 'zod';
import { findBook, lendBook, listBooks } from './books.js';

const listQuery = z.object({
  genre: z.enum(['novel', 'nonfiction', 'comic']).optional(),
});

const loanSchema = z.object({
  bookId: z.string().regex(/^bk-\d{3}$/),
  days: z.number().int().min(1).max(28),
});

export const app = new Hono();

app.get('/health', (c) => c.json({ status: 'ok' }));

app.get('/books', zValidator('query', listQuery), (c) => {
  const { genre } = c.req.valid('query');
  return c.json({ items: listBooks(genre) });
});

app.get('/books/:id', (c) => {
  const book = findBook(c.req.param('id'));
  if (!book) throw new HTTPException(404, { message: 'Book not found' });
  return c.json(book);
});

app.post(
  '/loans',
  zValidator('json', loanSchema, (result, c) => {
    if (!result.success) {
      return c.json({ error: 'Invalid request', issues: result.error.issues }, 400);
    }
  }),
  (c) => {
    const { bookId, days } = c.req.valid('json');
    const book = lendBook(bookId);
    if (!book) throw new HTTPException(409, { message: 'Book is not available' });
    return c.json({ bookId: book.id, days, status: 'lent' }, 201);
  },
);

app.notFound((c) => c.json({ error: 'Route not found' }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json({ error: err.message }, err.status);
  }
  console.error(err);
  return c.json({ error: 'Internal error' }, 500);
});
