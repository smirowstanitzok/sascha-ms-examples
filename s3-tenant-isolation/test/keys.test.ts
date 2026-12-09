// test/keys.test.ts
import { describe, expect, it } from 'vitest';
import { objectKey, tenantPrefix } from '../src/keys';

describe('S3 keys per tenant', () => {
  it('builds the prefix with a trailing slash', () => {
    expect(tenantPrefix('tsv-nord')).toBe('tenants/tsv-nord/');
  });

  it('joins prefix and file name', () => {
    expect(objectKey('tsv-nord', 'beitraege-2027.pdf')).toBe('tenants/tsv-nord/beitraege-2027.pdf');
  });

  it.each(['', 'TSV', 'a*', 'tsv/nord', 'x'.repeat(41)])('rejects tenant ID %j', (id) => {
    expect(() => tenantPrefix(id)).toThrow(/tenant ID/);
  });

  it.each(['../geheim.pdf', 'ordner/datei.pdf', '.env', 'a..b'])('rejects file name %j', (name) => {
    expect(() => objectKey('tsv-nord', name)).toThrow(/file name/);
  });
});
