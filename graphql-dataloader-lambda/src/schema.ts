// src/schema.ts
import {
  GraphQLID,
  GraphQLList,
  GraphQLNonNull,
  GraphQLObjectType,
  GraphQLSchema,
  GraphQLString,
} from "graphql";
import { QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { DocClient } from "./batch-get";
import type { Book, Loan, Member, TableNames } from "./model";

/** What every resolver can access – built fresh for each request. */
export interface RequestContext {
  client: DocClient;
  tables: TableNames;
  loaders: {
    books: { load(id: string): Promise<Book | null> };
    members: { load(id: string): Promise<Member | null> };
  };
}

const BookType = new GraphQLObjectType<Book, RequestContext>({
  name: "Book",
  fields: {
    bookId: { type: new GraphQLNonNull(GraphQLID) },
    title: { type: new GraphQLNonNull(GraphQLString) },
    author: { type: GraphQLString },
  },
});

const MemberType = new GraphQLObjectType<Member, RequestContext>({
  name: "Member",
  fields: {
    memberId: { type: new GraphQLNonNull(GraphQLID) },
    name: { type: new GraphQLNonNull(GraphQLString) },
  },
});

const LoanType = new GraphQLObjectType<Loan, RequestContext>({
  name: "Loan",
  fields: {
    loanId: { type: new GraphQLNonNull(GraphQLID) },
    dueDate: { type: new GraphQLNonNull(GraphQLString) },
    // These two resolvers run once per loan – without DataLoader that is 2 × N reads.
    book: { type: BookType, resolve: (loan, _args, ctx) => ctx.loaders.books.load(loan.bookId) },
    member: { type: MemberType, resolve: (loan, _args, ctx) => ctx.loaders.members.load(loan.memberId) },
  },
});

const QueryType = new GraphQLObjectType<unknown, RequestContext>({
  name: "Query",
  fields: {
    loansByBranch: {
      type: new GraphQLNonNull(new GraphQLList(new GraphQLNonNull(LoanType))),
      args: { branchId: { type: new GraphQLNonNull(GraphQLID) } },
      resolve: async (_root, args: { branchId: string }, ctx) => {
        const result = await ctx.client.send(
          new QueryCommand({
            TableName: ctx.tables.loans,
            KeyConditionExpression: "branchId = :b",
            ExpressionAttributeValues: { ":b": args.branchId },
          }),
        );
        return (result.Items ?? []) as Loan[];
      },
    },
  },
});

export const schema = new GraphQLSchema({ query: QueryType });
