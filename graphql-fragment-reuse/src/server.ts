// src/server.ts
import { ApolloServer, type ApolloServerPlugin } from '@apollo/server';
import { resolvers, typeDefs } from './schema.js';

export const LIMIT_ERROR_MESSAGE = 'Maximum fragment reuse exceeded';

// Logs rejected operations as a structured line so you can find
// and count them in CloudWatch Logs Insights.
const fragmentLimitLogger: ApolloServerPlugin = {
  async requestDidStart() {
    return {
      async validationDidStart() {
        return async (errors) => {
          if (errors?.some((f) => f.message === LIMIT_ERROR_MESSAGE)) {
            console.warn(JSON.stringify({ event: 'fragment-limit', message: LIMIT_ERROR_MESSAGE }));
          }
        };
      },
    };
  },
};

export function createServer(limit = Number(process.env.MAX_FRAGMENT_REUSE_WORK ?? 50_000)) {
  return new ApolloServer({
    typeDefs,
    resolvers,
    introspection: process.env.NODE_ENV !== 'production',
    validationOptions: { maxFragmentReuseWork: limit },
    plugins: [fragmentLimitLogger],
  });
}
