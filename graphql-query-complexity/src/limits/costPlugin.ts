// src/limits/costPlugin.ts
import type { ApolloServerPlugin, BaseContext } from '@apollo/server';
import { GraphQLError, getNullableType, isListType } from 'graphql';
import { getComplexity, simpleEstimator, type ComplexityEstimator } from 'graphql-query-complexity';

export interface CostLogEntry {
  operationName: string;
  cost: number;
  maxCost: number;
  blocked: boolean;
}

export interface CostLimitOptions {
  maxCost: number;
  // "report" only measures and lets everything through, "enforce" rejects queries that are too expensive
  mode?: 'enforce' | 'report';
  log?: (entry: CostLogEntry) => void;
}

// List fields cost 1 + first × (cost of one element)
export const listEstimator: ComplexityEstimator = ({ field, args, childComplexity }) => {
  if (!isListType(getNullableType(field.type))) return undefined; // next estimator
  const first = typeof args.first === 'number' ? args.first : 1;
  return 1 + first * childComplexity;
};

export const estimators: ComplexityEstimator[] = [
  listEstimator,
  simpleEstimator({ defaultComplexity: 1 }), // all other fields: 1 + children
];

const defaultLog = (entry: CostLogEntry) =>
  console.log(JSON.stringify({ msg: 'graphql_cost', ...entry }));

export function costLimitPlugin(options: CostLimitOptions): ApolloServerPlugin<BaseContext> {
  const { maxCost, mode = 'enforce', log = defaultLog } = options;
  return {
    async requestDidStart() {
      return {
        // Document AND variables are known here – unlike in validationRules
        async didResolveOperation({ request, document, schema, operationName }) {
          const cost = getComplexity({
            schema,
            query: document,
            variables: request.variables ?? {},
            operationName: operationName ?? undefined,
            estimators,
          });
          const blocked = mode === 'enforce' && cost > maxCost;
          log({ operationName: operationName ?? 'anonymous', cost, maxCost, blocked });
          if (blocked) {
            throw new GraphQLError(`Query too expensive: cost ${cost}, allowed is ${maxCost}.`, {
              extensions: { code: 'QUERY_TOO_COMPLEX', cost, maxCost, http: { status: 400 } },
            });
          }
        },
      };
    },
  };
}
