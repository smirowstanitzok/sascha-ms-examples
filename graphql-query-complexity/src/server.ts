// src/server.ts
import { ApolloServer } from '@apollo/server';
import { costLimitPlugin, type CostLogEntry } from './limits/costPlugin';
import { depthLimit } from './limits/depthLimit';
import { resolvers, typeDefs } from './schema';

export interface LimitConfig {
  maxDepth: number;
  maxCost: number;
  costMode: 'enforce' | 'report';
  maxTokens: number;
  introspection: boolean;
  log?: (entry: CostLogEntry) => void;
}

export function configFromEnv(env: NodeJS.ProcessEnv = process.env): LimitConfig {
  return {
    maxDepth: Number(env.MAX_DEPTH ?? 6),
    maxCost: Number(env.MAX_COST ?? 1000),
    costMode: env.COST_MODE === 'report' ? 'report' : 'enforce',
    maxTokens: Number(env.MAX_TOKENS ?? 2000),
    introspection: env.ALLOW_INTROSPECTION === 'true',
  };
}

export function createServer(config: LimitConfig = configFromEnv()) {
  return new ApolloServer({
    typeDefs,
    resolvers,
    introspection: config.introspection,
    // No stack traces for clients, even if NODE_ENV is missing
    includeStacktraceInErrorResponses: false,
    // Layer 1: abort overly long documents while parsing
    parseOptions: { maxTokens: config.maxTokens },
    // Layer 2: limit fragment expansion (off by default in Apollo)
    maxRecursiveSelections: 5_000,
    // Layer 3: limit depth
    validationRules: [depthLimit(config.maxDepth)],
    // Layer 4: estimate cost with the real variables
    plugins: [costLimitPlugin({ maxCost: config.maxCost, mode: config.costMode, log: config.log })],
  });
}
