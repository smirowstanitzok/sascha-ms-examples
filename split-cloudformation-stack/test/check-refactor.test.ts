// test/check-refactor.test.ts
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { check, loadTemplate } from '../scripts/check-refactor.js';

const load = (f: string) => loadTemplate(readFileSync(`templates/${f}`, 'utf8'));

describe('check-refactor', () => {
  it('accepts the example templates', () => {
    const findings = check([load('before.yaml')],
      [load('bike-rental-data.yaml'), load('bike-rental.yaml')]);
    expect(findings).toEqual([]);
  });

  it('reports new resources and unsupported types', () => {
    const extra = loadTemplate(`
Resources:
  RentBikeAsyncConfig:
    Type: AWS::Lambda::EventInvokeConfig
    Properties:
      FunctionName: !Ref RentBikeFunction
      Qualifier: $LATEST
`);
    const msgs = check([load('before.yaml')],
      [load('bike-rental-data.yaml'), load('bike-rental.yaml'), extra]).map((f) => f.message);
    expect(msgs).toContainEqual(expect.stringMatching(/RentBikeAsyncConfig is new/));
    expect(msgs).toContainEqual(expect.stringMatching(/cannot be moved/));
  });

  it('warns about a table without Retain', () => {
    const t = loadTemplate('Resources:\n  T:\n    Type: AWS::DynamoDB::Table\n');
    expect(check([t], [t])).toEqual([
      { level: 'WARNING', message: 'T: AWS::DynamoDB::Table without DeletionPolicy Retain' },
    ]);
  });
});
