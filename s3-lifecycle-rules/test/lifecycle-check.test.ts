// test/lifecycle-check.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkLifecycle, type LifecycleConfiguration } from '../src/lifecycle-check.ts';

const load = (name: string): LifecycleConfiguration =>
  JSON.parse(readFileSync(new URL(`../examples/${name}`, import.meta.url), 'utf8'));

const codes = (config: LifecycleConfiguration, versioning?: 'Enabled') =>
  checkLifecycle(config, { versioning }).map((f) => f.code);

describe('checkLifecycle', () => {
  it('accepts the library example without findings', () => {
    expect(checkLifecycle(load('library-media.json'), { versioning: 'Enabled' })).toEqual([]);
  });

  it('finds all problems in the broken example', () => {
    expect(codes(load('broken.json'), 'Enabled')).toEqual([
      'PREFIX_LEADING_SLASH',
      'IA_TOO_EARLY',
      'TRANSITION_GAP',
      'EARLY_EXPIRATION',
      'SMALL_OBJECT_TRANSITION',
      'NO_ABORT_MPU',
      'NO_NONCURRENT_EXPIRATION',
      'NO_DELETE_MARKER_CLEANUP',
    ]);
  });

  it('respects the minimum storage duration between two transitions', () => {
    const config: LifecycleConfiguration = {
      Rules: [
        {
          ID: 'archive',
          Status: 'Enabled',
          Filter: { Prefix: 'a/' },
          Transitions: [
            { Days: 30, StorageClass: 'GLACIER_IR' },
            { Days: 119, StorageClass: 'DEEP_ARCHIVE' },
          ],
          AbortIncompleteMultipartUpload: { DaysAfterInitiation: 7 },
        },
      ],
    };
    expect(codes(config)).toEqual(['TRANSITION_GAP']);
    config.Rules[0].Transitions![1].Days = 120;
    expect(codes(config)).toEqual([]);
  });

  it('sorts transitions by day before comparing', () => {
    const config: LifecycleConfiguration = {
      Rules: [
        {
          ID: 'unsorted',
          Status: 'Enabled',
          Filter: { Prefix: 'b/' },
          Transitions: [
            { Days: 400, StorageClass: 'DEEP_ARCHIVE' },
            { Days: 30, StorageClass: 'STANDARD_IA' },
          ],
          AbortIncompleteMultipartUpload: { DaysAfterInitiation: 3 },
        },
      ],
    };
    expect(codes(config)).toEqual([]);
  });

  it('ignores disabled rules except for a note', () => {
    const config: LifecycleConfiguration = {
      Rules: [
        { ID: 'old', Status: 'Disabled', Filter: { Prefix: '/x/' }, Transitions: [{ Days: 1, StorageClass: 'STANDARD_IA' }] },
        { ID: 'cleanup', Status: 'Enabled', Filter: {}, AbortIncompleteMultipartUpload: { DaysAfterInitiation: 7 } },
      ],
    };
    expect(codes(config)).toEqual(['RULE_DISABLED']);
  });

  it('does not count an abort rule with a tag filter', () => {
    const config: LifecycleConfiguration = {
      Rules: [
        {
          ID: 'tagged',
          Status: 'Enabled',
          Filter: { Tag: { Key: 'team', Value: 'catalog' } },
          AbortIncompleteMultipartUpload: { DaysAfterInitiation: 7 },
        },
      ],
    };
    expect(codes(config)).toEqual(['ABORT_MPU_WITH_TAGS', 'NO_ABORT_MPU']);
  });

  it('reports duplicate rule IDs', () => {
    const rule = { ID: 'same', Status: 'Enabled' as const, Filter: {}, AbortIncompleteMultipartUpload: { DaysAfterInitiation: 7 } };
    expect(codes({ Rules: [rule, { ...rule }] })).toEqual(['DUPLICATE_ID']);
  });
});
