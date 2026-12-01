// src/list-controls.ts
import {
  BatchDescribeTypeConfigurationsCommand,
  CloudFormationClient,
  ListTypesCommand,
  type TypeSummary,
} from "@aws-sdk/client-cloudformation";

const cfn = new CloudFormationClient({});

const types: TypeSummary[] = [];
let NextToken: string | undefined;
do {
  const page = await cfn.send(
    new ListTypesCommand({
      Type: "HOOK",
      Visibility: "PUBLIC",
      Filters: { Category: "AWS_MANAGED", TypeNamePrefix: "AWS::Controls" },
      NextToken,
    }),
  );
  types.push(...(page.TypeSummaries ?? []));
  NextToken = page.NextToken;
} while (NextToken);

// Fetch configurations in small batches
for (let i = 0; i < types.length; i += 20) {
  const batch = types.slice(i, i + 20);
  const res = await cfn.send(
    new BatchDescribeTypeConfigurationsCommand({
      TypeConfigurationIdentifiers: batch.map((t) => ({ Type: "HOOK", TypeName: t.TypeName })),
    }),
  );
  for (const t of batch) {
    const cfg = res.TypeConfigurations?.find((c) => c.TypeName === t.TypeName);
    const hook = cfg?.Configuration
      ? JSON.parse(cfg.Configuration).CloudFormationConfiguration?.HookConfiguration
      : undefined;
    const state = hook ? `${hook.HookInvocationStatus} / ${hook.FailureMode}` : "not configured";
    console.log(`${t.TypeName}  ->  ${state}`);
  }
}
console.log(`${types.length} controls found.`);
