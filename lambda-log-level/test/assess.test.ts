// test/assess.test.ts
import { describe, expect, it } from 'vitest';
import { assessLoggingConfig } from '../scripts/assess.js';

describe('assessLoggingConfig', () => {
  it('warns about the text format', () => {
    const result = assessLoggingConfig({ FunctionName: 'return-bike', LoggingConfig: { LogFormat: 'Text' } });
    expect(result).toHaveLength(1);
    expect(result[0].message).toMatch(/Text format/);
  });

  it('treats a missing LoggingConfig like the text format', () => {
    const result = assessLoggingConfig({ FunctionName: 'legacy' });
    expect(result[0].severity).toBe('warn');
  });

  it('accepts JSON with INFO/INFO and the default log group', () => {
    const result = assessLoggingConfig({
      FunctionName: 'return-bike',
      LoggingConfig: { LogFormat: 'JSON', ApplicationLogLevel: 'INFO', SystemLogLevel: 'INFO', LogGroup: '/aws/lambda/return-bike' },
    });
    expect(result).toEqual([]);
  });

  it('flags DEBUG and a system log level of WARN', () => {
    const result = assessLoggingConfig({
      FunctionName: 'nightly-report',
      LoggingConfig: { LogFormat: 'JSON', ApplicationLogLevel: 'DEBUG', SystemLogLevel: 'WARN' },
    });
    expect(result.map((f) => f.message)).toEqual([
      expect.stringMatching(/application log level DEBUG/),
      expect.stringMatching(/platform\.report/),
    ]);
  });

  it('reports a custom log group as info', () => {
    const result = assessLoggingConfig({
      FunctionName: 'return-bike',
      LoggingConfig: { LogFormat: 'JSON', ApplicationLogLevel: 'INFO', SystemLogLevel: 'INFO', LogGroup: '/bike-rental/shared' },
    });
    expect(result).toEqual([{ functionName: 'return-bike', severity: 'info', message: 'custom log group /bike-rental/shared' }]);
  });
});
