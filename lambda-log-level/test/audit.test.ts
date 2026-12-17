// test/audit.test.ts
import { describe, expect, it } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { LambdaClient, ListFunctionsCommand, paginateListFunctions } from '@aws-sdk/client-lambda';
import { assessLoggingConfig } from '../scripts/assess.js';

describe('audit over several pages', () => {
  it('checks all functions returned by ListFunctions', async () => {
    const mock = mockClient(LambdaClient);
    mock
      .on(ListFunctionsCommand, { Marker: undefined })
      .resolves({ Functions: [{ FunctionName: 'a', LoggingConfig: { LogFormat: 'Text' } }], NextMarker: 'p2' })
      .on(ListFunctionsCommand, { Marker: 'p2' })
      .resolves({ Functions: [{ FunctionName: 'b', LoggingConfig: { LogFormat: 'JSON', ApplicationLogLevel: 'INFO', SystemLogLevel: 'INFO' } }] });

    const names: string[] = [];
    const warnings: string[] = [];
    for await (const page of paginateListFunctions({ client: new LambdaClient({ region: 'eu-central-1' }) }, {})) {
      for (const fn of page.Functions ?? []) {
        names.push(fn.FunctionName!);
        warnings.push(...assessLoggingConfig(fn).map((f) => f.functionName));
      }
    }
    expect(names).toEqual(['a', 'b']);
    expect(warnings).toEqual(['a']);
    mock.restore();
  });
});
