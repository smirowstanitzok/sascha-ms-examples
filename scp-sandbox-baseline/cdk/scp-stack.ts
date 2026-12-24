// cdk/scp-stack.ts
// Alternative to the Serverless Framework: the same SCPs as a CDK stack.
import { Stack, type StackProps, CfnOutput } from 'aws-cdk-lib';
import { CfnPolicy } from 'aws-cdk-lib/aws-organizations';
import type { Construct } from 'constructs';
import { sandboxConfig } from '../src/config.js';
import { buildPolicies } from '../src/policies.js';

export interface ScpStackProps extends StackProps {
  sandboxOuId: string;
}

export class SandboxScpStack extends Stack {
  constructor(scope: Construct, id: string, props: ScpStackProps) {
    super(scope, id, props);

    for (const policy of buildPolicies(sandboxConfig)) {
      const scp = new CfnPolicy(this, policy.name, {
        name: policy.name,
        description: policy.description,
        type: 'SERVICE_CONTROL_POLICY',
        content: policy.document, // as an object so drift detection works
        targetIds: [props.sandboxOuId],
      });
      new CfnOutput(this, `${policy.name}-id`, { value: scp.ref });
    }
  }
}
