// src/schema.ts
import { GraphQLError } from 'graphql';

export const MAX_PAGE_SIZE = 50;

export const typeDefs = /* GraphQL */ `
  type Query {
    books(first: Int = 10): [Book!]!
    book(id: ID!): Book
  }

  type Book {
    id: ID!
    title: String!
    author: Author!
    loans(first: Int = 10): [Loan!]!
  }

  type Author {
    id: ID!
    name: String!
    books(first: Int = 10): [Book!]!
  }

  type Loan {
    id: ID!
    readerId: String!
    dueDate: String!
    book: Book!
  }
`;

interface Book { id: string; title: string; authorId: string }
interface Author { id: string; name: string }
interface Loan { id: string; bookId: string; readerId: string; dueDate: string }

// Fictional sample data for a small city library
const authors: Author[] = [
  { id: 'a1', name: 'Ada Feldmann' },
  { id: 'a2', name: 'Jonas Birk' },
];
const books: Book[] = [
  { id: 'b1', title: 'Serverless for Beginners', authorId: 'a1' },
  { id: 'b2', title: 'Events Instead of Calls', authorId: 'a1' },
  { id: 'b3', title: 'The Quiet Library', authorId: 'a2' },
];
const loans: Loan[] = [
  { id: 'l1', bookId: 'b1', readerId: 'r-104', dueDate: '2027-01-20' },
  { id: 'l2', bookId: 'b3', readerId: 'r-221', dueDate: '2027-01-27' },
];

// Hard upper bound per list – independent of the cost limit
export function pageSize(first: number): number {
  if (!Number.isInteger(first) || first < 1 || first > MAX_PAGE_SIZE) {
    throw new GraphQLError(`first must be between 1 and ${MAX_PAGE_SIZE}.`, {
      extensions: { code: 'BAD_USER_INPUT' },
    });
  }
  return first;
}

export const resolvers = {
  Query: {
    books: (_: unknown, args: { first: number }) => books.slice(0, pageSize(args.first)),
    book: (_: unknown, args: { id: string }) => books.find((b) => b.id === args.id) ?? null,
  },
  Book: {
    author: (book: Book) => authors.find((a) => a.id === book.authorId),
    loans: (book: Book, args: { first: number }) =>
      loans.filter((l) => l.bookId === book.id).slice(0, pageSize(args.first)),
  },
  Author: {
    books: (author: Author, args: { first: number }) =>
      books.filter((b) => b.authorId === author.id).slice(0, pageSize(args.first)),
  },
  Loan: {
    book: (loan: Loan) => books.find((b) => b.id === loan.bookId),
  },
};
