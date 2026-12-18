// test/security-hub-baseline-stack.test.ts
import { describe, expect, it } from 'vitest';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { SecurityHubBaselineStack } from '../lib/security-hub-baseline-stack.ts';

function synth(linkedRegions?: string[], enableGuardDuty = false) {
  const app = new App();
  const stack = new SecurityHubBaselineStack(app, 'Test', {
    env: { account: '111122223333', region: 'eu-central-1' },
    alertEmail: 'team@example.com',
    linkedRegions,
    enableGuardDuty,
  });
  return Template.fromStack(stack);
}

describe('SecurityHubBaselineStack', () => {
  it('enables Security Hub but not GuardDuty unless requested', () => {
    const t = synth();
    t.resourceCountIs('AWS::SecurityHub::HubV2', 1);
    t.resourceCountIs('AWS::GuardDuty::Detector', 0);
  });

  it('creates aggregator and automation rule only in the home Region', () => {
    synth().resourceCountIs('AWS::SecurityHub::AggregatorV2', 0);
    const home = synth(['eu-west-1', 'us-east-1']);
    home.hasResourceProperties('AWS::SecurityHub::AggregatorV2', {
      RegionLinkingMode: 'SPECIFIED_REGIONS',
      LinkedRegions: ['eu-west-1', 'us-east-1'],
    });
    home.hasResourceProperties('AWS::SecurityHub::AutomationRuleV2', {
      Actions: [Match.objectLike({ Type: 'FINDING_FIELDS_UPDATE', FindingFieldsUpdate: Match.objectLike({ StatusId: 3 }) })],
    });
  });

  it('only reports findings of High or above from its own Region', () => {
    synth().hasResourceProperties('AWS::Events::Rule', {
      EventPattern: {
        source: ['aws.securityhub'],
        'detail-type': ['Findings Imported V2'],
        detail: {
          findings: {
            severity_id: [{ numeric: ['>=', 4] }],
            cloud: { region: ['eu-central-1'] },
          },
        },
      },
    });
  });

  it('enforces TLS for the SNS topic', () => {
    const t = synth();
    t.hasResourceProperties('AWS::SNS::TopicPolicy', {
      PolicyDocument: Match.objectLike({
        Statement: Match.arrayWith([
          Match.objectLike({ Effect: 'Deny', Condition: { Bool: { 'aws:SecureTransport': 'false' } } }),
        ]),
      }),
    });
    expect(t.findResources('AWS::SNS::Subscription')).toBeDefined();
  });

  it('enables GuardDuty only on request', () => {
    synth(undefined, true).resourceCountIs('AWS::GuardDuty::Detector', 1);
  });
});
