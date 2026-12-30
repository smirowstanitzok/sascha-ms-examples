// test/helpers.ts
import { buildSchema } from 'graphql';
import { typeDefs } from '../src/schema';

export const makeExecutableSchemaForTest = () => buildSchema(typeDefs);
