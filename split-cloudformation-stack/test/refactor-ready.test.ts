// test/refactor-ready.test.ts
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { buildApp, type Phase } from '../lib/build-app.js';

type Res = { Type: string; DeletionPolicy?: string };

// Collects all resources of all stacks as "Type LogicalId".
function inventory(phase: Phase) {
  const app = buildApp(phase, new App({ context: { phase } }));
  const entries: string[] = [];
  const retained: Record<string, string | undefined> = {};
  for (const stack of app.node.children) {
    const resources = Template.fromStack(stack as any).toJSON().Resources as Record<string, Res>;
    for (const [id, res] of Object.entries(resources)) {
      if (res.Type === 'AWS::CDK::Metadata') continue; // belongs to CDK, not to the app
      entries.push(`${res.Type} ${id}`);
      retained[id] = res.DeletionPolicy;
    }
  }
  return { entries: entries.sort(), retained };
}

describe('stack split', () => {
  const before = inventory('before');
  const after = inventory('after');

  it('contains exactly the same resources before and after', () => {
    expect(after.entries).toEqual(before.entries);
  });

  it('protects table and bucket with Retain in both phases', () => {
    for (const inv of [before, after]) {
      const stateful = inv.entries.filter((e) =>
        /^AWS::(DynamoDB::Table|S3::Bucket) /.test(e),
      );
      expect(stateful).toHaveLength(2);
      for (const e of stateful) {
        expect(inv.retained[e.split(' ')[1]]).toBe('Retain');
      }
    }
  });
});
