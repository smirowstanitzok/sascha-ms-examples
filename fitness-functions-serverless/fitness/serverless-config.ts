// fitness/serverless-config.ts
import { readFileSync } from "node:fs";
import { parse, type ScalarTag } from "yaml";

// CloudFormation short forms like !GetAtt become plain objects, so the rules can read them.
const cfnTags: ScalarTag[] = ["GetAtt", "Ref", "Sub"].map((name) => ({
  tag: `!${name}`,
  resolve: (value: string) => ({ [name]: value }),
}));

export interface FunctionConfig {
  handler: string;
  timeout?: number;
  logRetentionInDays?: number;
  events?: Array<Record<string, any>>;
}

export interface ServerlessConfig {
  service: string;
  provider: { logRetentionInDays?: number; timeout?: number };
  functions: Record<string, FunctionConfig>;
  resources?: { Resources?: Record<string, { Type: string; Properties?: Record<string, any> }> };
}

export function loadConfig(path = "serverless.yml"): ServerlessConfig {
  return parse(readFileSync(path, "utf8"), { customTags: cfnTags }) as ServerlessConfig;
}

export function handlerFile(handler: string): string {
  // "src/handlers/get-fee.handler" -> "src/handlers/get-fee.ts"
  return handler.replace(/\.[^./]+$/, ".ts");
}
