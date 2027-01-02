// scripts/check-policy.ts
import { readFileSync } from "node:fs";
import { parseDocument } from "yaml";

const MANAGED_PREFIX = "arn:aws:dataprotection::aws:data-identifier/";
const NAME_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
// Characters that CloudWatch Logs allows in a custom regex (max. 200 characters)
const REGEX_CHARS = /^[A-Za-z0-9_#=@/;,\- '"^$?[\]{}|\\*+.]+$/;

interface CustomIdentifier {
  Name: string;
  Regex: string;
}

interface Statement {
  Sid?: string;
  DataIdentifier: string[];
  Operation: { Audit?: { FindingsDestination?: object }; Deidentify?: { MaskConfig?: object } };
}

export interface Policy {
  Name?: string;
  Version?: string;
  Configuration?: { CustomDataIdentifier?: CustomIdentifier[] };
  Statement?: Statement[];
}

export function validatePolicy(policy: Policy): string[] {
  const errors: string[] = [];
  const custom = policy.Configuration?.CustomDataIdentifier ?? [];
  const statements = policy.Statement ?? [];

  if (policy.Version !== "2021-06-01") errors.push('Version must be "2021-06-01".');
  if (JSON.stringify(policy).length > 30720) errors.push("The policy is longer than 30,720 characters.");

  if (statements.length !== 2) {
    errors.push(`Exactly 2 statements are required (found: ${statements.length}).`);
    return errors;
  }

  const audit = statements.find((s) => s.Operation?.Audit);
  const mask = statements.find((s) => s.Operation?.Deidentify);
  if (!audit) errors.push("An Audit statement is missing.");
  if (!mask) errors.push("A Deidentify statement is missing.");
  if (audit && !audit.Operation.Audit?.FindingsDestination) {
    errors.push("Audit needs a FindingsDestination object (it may be empty).");
  }
  const maskConfig = mask?.Operation.Deidentify?.MaskConfig;
  if (mask && (!maskConfig || Object.keys(maskConfig).length > 0)) {
    errors.push('Deidentify needs an empty "MaskConfig": {}.');
  }
  if (audit && mask && JSON.stringify(audit.DataIdentifier) !== JSON.stringify(mask.DataIdentifier)) {
    errors.push("The DataIdentifier lists of both statements must match exactly.");
  }

  if (custom.length > 10) errors.push(`At most 10 custom identifiers are allowed (found: ${custom.length}).`);
  const customNames = new Set<string>();
  for (const c of custom) {
    if (!NAME_PATTERN.test(c.Name)) errors.push(`Invalid name: "${c.Name}".`);
    if (c.Regex.length > 200) errors.push(`Regex of ${c.Name} is longer than 200 characters.`);
    if (!REGEX_CHARS.test(c.Regex)) errors.push(`Regex of ${c.Name} contains characters that are not allowed.`);
    customNames.add(c.Name);
  }

  for (const id of audit?.DataIdentifier ?? []) {
    if (!id.startsWith(MANAGED_PREFIX) && !customNames.has(id)) {
      errors.push(`"${id}" is neither a managed nor a defined custom identifier.`);
    }
  }
  return errors;
}

/** Checks which custom identifiers match a sample line (JavaScript regex as an approximation). */
export function matchSamples(policy: Policy, samples: string[]): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const c of policy.Configuration?.CustomDataIdentifier ?? []) {
    const re = new RegExp(c.Regex);
    result[c.Name] = samples.filter((s) => re.test(s));
  }
  return result;
}

export function loadPolicy(file: string, logicalId = "AskLogGroup"): Policy {
  // Tolerate CloudFormation tags such as !Ref and !GetAtt
  const customTags = ["!Ref", "!GetAtt", "!Sub"].map((tag) => ({
    tag,
    resolve: (value: string) => ({ [tag.slice(1)]: value }),
  }));
  const doc = parseDocument(readFileSync(file, "utf8"), { customTags });
  // toJS() also resolves YAML anchors such as *identifiers
  const config = doc.toJS() as { resources?: { extensions?: Record<string, any> } };
  const policy = config.resources?.extensions?.[logicalId]?.Properties?.DataProtectionPolicy;
  if (!policy) throw new Error(`No DataProtectionPolicy found for ${logicalId}.`);
  return policy as Policy;
}

if (process.argv[1]?.endsWith("check-policy.ts")) {
  const file = process.argv[2] ?? "serverless.yml";
  const policy = loadPolicy(file);
  const errors = validatePolicy(policy);
  const samples = [
    "Please extend my card BIB-20251234",
    "Please transfer the fee from DE89 3704 0044 0532 0130 00",
    "Do you have new crime novels?",
  ];
  console.log(JSON.stringify(matchSamples(policy, samples), null, 2));
  if (errors.length) {
    console.error(errors.map((e) => `✗ ${e}`).join("\n"));
    process.exit(1);
  }
  console.log(`✓ Policy "${policy.Name}" is valid.`);
}
