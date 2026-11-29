// src/app.test.ts
import { describe, expect, it } from 'vitest';
import { app } from './app.js';

const lend = (body: unknown) =>
  app.request('/loans', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

describe('library API', () => {
  it('filters books by genre', async () => {
    const res = await app.request('/books?genre=comic');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBe('bk-103');
  });

  it('returns 404 for an unknown book', async () => {
    const res = await app.request('/books/bk-999');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Book not found' });
  });

  it('rejects an invalid loan with 400', async () => {
    const res = await lend({ bookId: 'bk-101', days: 0 });
    expect(res.status).toBe(400);
  });

  it('lends a book only once', async () => {
    expect((await lend({ bookId: 'bk-101', days: 14 })).status).toBe(201);
    expect((await lend({ bookId: 'bk-101', days: 14 })).status).toBe(409);
  });
});
