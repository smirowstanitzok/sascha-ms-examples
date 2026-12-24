// scripts/validate.ts
// Lets IAM Access Analyzer check every SCP (syntax, warnings, suggestions).
import { AccessAnalyzerClient, ValidatePolicyCommand } from '@aws-sdk/client-accessanalyzer';
import { sandboxConfig } from '../src/config.js';
import { buildPolicies, minify } from '../src/policies.js';

const client = new AccessAnalyzerClient({ region: sandboxConfig.region });
let blocking = 0;

for (const policy of buildPolicies(sandboxConfig)) {
  const res = await client.send(new ValidatePolicyCommand({
    policyType: 'SERVICE_CONTROL_POLICY',
    policyDocument: minify(policy.document),
  }));
  const findings = res.findings ?? [];
  for (const f of findings) {
    console.log(`${policy.name}: ${f.findingType} ${f.issueCode} – ${f.findingDetails}`);
    if (f.findingType === 'ERROR' || f.findingType === 'SECURITY_WARNING') blocking++;
  }
  if (findings.length === 0) console.log(`${policy.name}: no findings`);
}

process.exit(blocking > 0 ? 1 : 0);
