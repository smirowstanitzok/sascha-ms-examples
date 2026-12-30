// test/limits.test.ts
import { describe, expect, it } from 'vitest';
import { parse } from 'graphql';
import { makeExecutableSchemaForTest } from './helpers';
import { getComplexity } from 'graphql-query-complexity';
import { estimators, type CostLogEntry } from '../src/limits/costPlugin';
import { createServer, type LimitConfig } from '../src/server';

const baseConfig: LimitConfig = {
  maxDepth: 6,
  maxCost: 1000,
  costMode: 'enforce',
  maxTokens: 2000,
  introspection: false,
};

async function run(query: string, variables?: Record<string, unknown>, config: Partial<LimitConfig> = {}) {
  const logs: CostLogEntry[] = [];
  const server = createServer({ ...baseConfig, log: (e) => logs.push(e), ...config });
  const response = await server.executeOperation({ query, variables });
  await server.stop();
  if (response.body.kind !== 'single') throw new Error('Unexpected response');
  return { result: response.body.singleResult, status: response.http.status, logs };
}

const NESTED = /* GraphQL */ `
  query Nested($n: Int) {
    books(first: $n) {
      author {
        books(first: $n) {
          author {
            books(first: $n) { title }
          }
        }
      }
    }
  }
`;

describe('Protection limits of the library API', () => {
  it('lets a normal query through and logs the cost', async () => {
    const { result, logs } = await run(`query List { books(first: 10) { title author { name } } }`);
    expect(result.errors).toBeUndefined();
    expect(logs).toEqual([{ operationName: 'List', cost: 31, maxCost: 1000, blocked: false }]);
  });

  it('rejects a query that is too deep during validation', async () => {
    const { result } = await run(`{ books { author { books { author { books { author { name } } } } } } }`);
    expect(result.errors?.[0]?.message).toBe('Query too deep: 7 levels, allowed are 6.');
  });

  it('rejects a shallow but expensive query via variables', async () => {
    const { result, status, logs } = await run(NESTED, { n: 50 });
    expect(result.errors?.[0]?.message).toBe('Query too expensive: cost 130101, allowed is 1000.');
    expect(result.errors?.[0]?.extensions?.code).toBe('QUERY_TOO_COMPLEX');
    expect(status).toBe(400);
    expect(logs[0]?.blocked).toBe(true);
  });

  it('only measures in report mode and lets the query through', async () => {
    const { result, logs } = await run(NESTED, { n: 2 }, { costMode: 'report', maxCost: 10 });
    expect(result.errors).toBeUndefined();
    expect(logs[0]).toMatchObject({ cost: 21, blocked: false });
  });

  it('aborts very long documents while parsing', async () => {
    const fields = Array.from({ length: 1500 }, (_, i) => `t${i}: title`).join(' ');
    const { result } = await run(`{ books { ${fields} } }`);
    expect(result.errors?.[0]?.message).toMatch(/2000 tokens/);
  });

  it('rejects oversized pages even without a cost limit', async () => {
    const { result } = await run(`{ books(first: 500) { title } }`, undefined, { maxCost: 1_000_000 });
    expect(result.errors?.[0]?.message).toBe('first must be between 1 and 50.');
  });
});

describe('Common mistake: cost estimation without variables', () => {
  it('heavily underestimates the same query without variables', () => {
    const schema = makeExecutableSchemaForTest();
    const query = parse(NESTED);
    const withoutVariables = getComplexity({ schema, query, estimators, variables: {} });
    const withVariables = getComplexity({ schema, query, estimators, variables: { n: 50 } });
    expect(withoutVariables).toBe(1221);
    expect(withVariables).toBe(130101);
  });
});
