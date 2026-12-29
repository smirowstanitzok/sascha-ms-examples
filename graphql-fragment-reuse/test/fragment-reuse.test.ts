// test/fragment-reuse.test.ts
import { buildSchema, parse, validate } from 'graphql';
import { describe, expect, it } from 'vitest';
import { splitOperations, measureFragmentWork } from '../src/fragment-work.js';
import { typeDefs } from '../src/schema.js';
import { LIMIT_ERROR_MESSAGE, createServer } from '../src/server.js';
import { doublingQuery } from './attack.js';

const schema = buildSchema(typeDefs);

describe('MaxFragmentReuseRule in the default rules', () => {
  it('accepts normal queries with fragments', () => {
    const document = parse('{ books { ...K } } fragment K on Book { id title }');
    expect(validate(schema, document)).toHaveLength(0);
  });

  it('rejects the doubling fragment chain', () => {
    const errors = validate(schema, parse(doublingQuery(16)));
    expect(errors.map((f) => f.message)).toContain(LIMIT_ERROR_MESSAGE);
  });
});

describe('measureFragmentWork', () => {
  it('does not count the first use', () => {
    const once = parse('{ book(id: "1") { ...K } } fragment K on Book { id title }');
    expect(measureFragmentWork(schema, once)).toBe(0);
  });

  it('counts every further use with the weight of the fragment', () => {
    // K weighs 2 (id, title). Three uses: the first is free, two cost 2 each.
    const threeTimes = parse(`{
      book(id: "1") { ...K recommendation { ...K } similar { ...K } }
    } fragment K on Book { id title }`);
    expect(measureFragmentWork(schema, threeTimes)).toBe(4);
  });

  it('measures each operation of a document separately', () => {
    const document = parse(`
      query A { book(id: "1") { ...K } }
      query B { book(id: "1") { ...K similar { ...K } } }
      fragment K on Book { id }
    `);
    const result = splitOperations(document).map((op) => [op.name, measureFragmentWork(schema, op.document)]);
    expect(result).toEqual([['A', 0], ['B', 1]]);
  });

  it('grows exponentially for the attack chain', () => {
    const values = [6, 7, 8].map((n) => measureFragmentWork(schema, parse(doublingQuery(n))) ?? -1);
    expect(values[1]).toBeGreaterThan(values[0] * 1.9);
    expect(values[2]).toBeGreaterThan(values[1] * 1.9);
  });
});

describe('Apollo Server with a custom limit', () => {
  it('responds with GRAPHQL_VALIDATION_FAILED when the limit applies', async () => {
    const server = createServer(100);
    const response = await server.executeOperation({ query: doublingQuery(8) });
    expect(response.body.kind).toBe('single');
    if (response.body.kind !== 'single') return;
    const errors = response.body.singleResult.errors ?? [];
    expect(errors[0]?.message).toBe(LIMIT_ERROR_MESSAGE);
    expect(errors[0]?.extensions?.code).toBe('GRAPHQL_VALIDATION_FAILED');
    await server.stop();
  });

  it('executes allowed queries normally', async () => {
    const server = createServer(100);
    const response = await server.executeOperation({
      query: '{ book(id: "1") { title recommendation { title } } }',
    });
    if (response.body.kind !== 'single') throw new Error('single response expected');
    expect(response.body.singleResult.data).toEqual({
      book: { title: 'The Book Thief of the Harbour Town', recommendation: { title: 'Night Train to South Lisbon' } },
    });
    await server.stop();
  });
});
