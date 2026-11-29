// src/types.ts
export type OrderRequest = {
  isbn: string;
  quantity: number;
  couponCode?: string;
};

export type Book = {
  isbn: string;
  title: string;
  priceCents: number;
  stock: number;
};

export type Order = {
  orderId: string;
  isbn: string;
  quantity: number;
  totalCents: number;
};

// The business logic only knows this interface, not DynamoDB
export interface BookRepository {
  findByIsbn(isbn: string): Promise<Book | undefined>;
  saveOrder(order: Order): Promise<void>;
}
