// src/handler.ts
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { graphql } from "graphql";
import { createLoaders } from "./loaders";
import type { TableNames } from "./model";
import { schema } from "./schema";

// The SDK client may live outside the handler (reused across invocations) ...
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const tables: TableNames = {
  books: process.env.BOOKS_TABLE ?? "",
  members: process.env.MEMBERS_TABLE ?? "",
  loans: process.env.LOANS_TABLE ?? "",
};

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  let body: { query?: string; variables?: Record<string, unknown> };
  try {
    body = JSON.parse(event.body ?? "{}");
  } catch {
    return { statusCode: 400, body: JSON.stringify({ errors: [{ message: "Invalid JSON" }] }) };
  }
  if (!body.query) {
    return { statusCode: 400, body: JSON.stringify({ errors: [{ message: "Missing query" }] }) };
  }

  // ... but the loaders are created per request, so their cache never leaks.
  const result = await graphql({
    schema,
    source: body.query,
    variableValues: body.variables,
    contextValue: { client, tables, loaders: createLoaders(client, tables) },
  });

  return {
    statusCode: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(result),
  };
};
