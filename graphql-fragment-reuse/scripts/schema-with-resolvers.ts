// scripts/schema-with-resolvers.ts
import { buildSchema, type GraphQLSchema } from 'graphql';
import { resolvers, typeDefs } from '../src/schema.js';

// Attaches the resolvers to a schema built with buildSchema, without an extra package.
export function makeExecutableSchema(): GraphQLSchema {
  const schema = buildSchema(typeDefs);
  for (const [typeName, fields] of Object.entries(resolvers)) {
    const type = schema.getType(typeName);
    if (!type || !('getFields' in type)) continue;
    const allFields = type.getFields() as Record<string, { resolve?: unknown }>;
    for (const [field, resolve] of Object.entries(fields)) allFields[field].resolve = resolve;
  }
  return schema;
}
