// cdk/profiles-stack.ts
import { Stack, type StackProps, CfnOutput } from 'aws-cdk-lib';
import { CfnApplicationInferenceProfile } from 'aws-cdk-lib/aws-bedrock';
import type { Construct } from 'constructs';

const SYSTEM_PROFILE = 'eu.anthropic.claude-haiku-4-5-20251001-v1:0';

export class ProfilesStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const teams = [
      { team: 'workshop', feature: 'damage-report' },
      { team: 'service', feature: 'customer-chat' },
    ];

    for (const { team, feature } of teams) {
      const profile = new CfnApplicationInferenceProfile(this, `${feature}-profile`, {
        inferenceProfileName: `radwerk-${feature}`,
        modelSource: {
          copyFrom: `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/${SYSTEM_PROFILE}`,
        },
        tags: [
          { key: 'team', value: team },
          { key: 'feature', value: feature },
        ],
      });
      new CfnOutput(this, `${feature}-arn`, { value: profile.attrInferenceProfileArn });
    }
  }
}
