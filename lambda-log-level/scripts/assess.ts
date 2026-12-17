// scripts/assess.ts
import type { FunctionConfiguration } from '@aws-sdk/client-lambda';

export type Finding = {
  functionName: string;
  severity: 'warn' | 'info';
  message: string;
};

// Checks one function's logging configuration and returns findings
export function assessLoggingConfig(fn: FunctionConfiguration): Finding[] {
  const name = fn.FunctionName ?? 'unknown';
  const cfg = fn.LoggingConfig ?? {};
  const findings: Finding[] = [];

  if (cfg.LogFormat !== 'JSON') {
    findings.push({
      functionName: name,
      severity: 'warn',
      message: 'Text format: no log-level filtering, DEBUG lines are always stored',
    });
    return findings;
  }

  if (cfg.ApplicationLogLevel === 'DEBUG' || cfg.ApplicationLogLevel === 'TRACE') {
    findings.push({
      functionName: name,
      severity: 'warn',
      message: `application log level ${cfg.ApplicationLogLevel}: intended or left over from debugging?`,
    });
  }

  if (cfg.SystemLogLevel === 'WARN') {
    findings.push({
      functionName: name,
      severity: 'warn',
      message: 'system log level WARN: successful platform.report entries (duration, memory) are dropped',
    });
  }

  const defaultGroup = `/aws/lambda/${name}`;
  if (cfg.LogGroup && cfg.LogGroup !== defaultGroup) {
    findings.push({
      functionName: name,
      severity: 'info',
      message: `custom log group ${cfg.LogGroup}`,
    });
  }

  return findings;
}
