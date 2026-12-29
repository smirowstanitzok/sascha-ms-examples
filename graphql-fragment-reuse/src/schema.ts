// src/schema.ts
export const typeDefs = /* GraphQL */ `
  type Query {
    book(id: ID!): Book
    books: [Book!]!
  }

  type Book {
    id: ID!
    title: String!
    author: String!
    "A book the library recommends next"
    recommendation: Book
    "Other books on the same topic"
    similar: [Book!]!
  }
`;

type Book = { id: string; title: string; author: string; recommendationId: string };

const catalogue: Book[] = [
  { id: '1', title: 'The Book Thief of the Harbour Town', author: 'Mara Lind', recommendationId: '2' },
  { id: '2', title: 'Night Train to South Lisbon', author: 'Jonas Ebert', recommendationId: '3' },
  { id: '3', title: 'The Archive of Lost Maps', author: 'Ida Wolke', recommendationId: '1' },
];

const findBook = (id: string) => catalogue.find((b) => b.id === id) ?? null;

export const resolvers = {
  Query: {
    book: (_: unknown, args: { id: string }) => findBook(args.id),
    books: () => catalogue,
  },
  Book: {
    recommendation: (book: Book) => findBook(book.recommendationId),
    similar: (book: Book) => catalogue.filter((b) => b.id !== book.id),
  },
};
