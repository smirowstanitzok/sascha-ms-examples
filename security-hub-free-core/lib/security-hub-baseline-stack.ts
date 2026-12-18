// lib/security-hub-baseline-stack.ts
import { Stack, type StackProps } from 'aws-cdk-lib';
import * as securityhub from 'aws-cdk-lib/aws-securityhub';
import * as guardduty from 'aws-cdk-lib/aws-guardduty';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subs from 'aws-cdk-lib/aws-sns-subscriptions';
import type { Construct } from 'constructs';
import { criticalFindingPattern } from './finding-pattern.ts';

export interface SecurityHubBaselineProps extends StackProps {
  /** Email address for findings with severity “High” or above */
  alertEmail: string;
  /** Only set in the home Region: Regions whose findings are aggregated here */
  linkedRegions?: string[];
  /** Also enable GuardDuty? It costs money, so it is off by default. */
  enableGuardDuty?: boolean;
}

export class SecurityHubBaselineStack extends Stack {
  constructor(scope: Construct, id: string, props: SecurityHubBaselineProps) {
    super(scope, id, props);

    // 1. Enable Security Hub without the Essentials plan (the free core)
    const hub = new securityhub.CfnHubV2(this, 'Hub', {
      tags: { team: 'platform' },
    });

    // 2. Optional source of findings: GuardDuty (paid!)
    if (props.enableGuardDuty) {
      new guardduty.CfnDetector(this, 'GuardDuty', {
        enable: true,
        findingPublishingFrequency: 'FIFTEEN_MINUTES',
      });
    }

    // 3. Home Region only: aggregate Regions and create rules
    if (props.linkedRegions && props.linkedRegions.length > 0) {
      const aggregator = new securityhub.CfnAggregatorV2(this, 'Aggregator', {
        regionLinkingMode: 'SPECIFIED_REGIONS',
        linkedRegions: props.linkedRegions,
      });
      aggregator.addResourceDependency(hub);

      // Automatically suppress findings on resources tagged environment=sandbox
      const sandboxRule = new securityhub.CfnAutomationRuleV2(this, 'SandboxRule', {
        ruleName: 'suppress-sandbox-findings',
        description: 'Findings on sandbox resources are suppressed and commented.',
        ruleOrder: 10,
        ruleStatus: 'ENABLED',
        criteria: {
          ocsfFindingCriteria: {
            compositeOperator: 'AND',
            compositeFilters: [
              {
                operator: 'AND',
                mapFilters: [
                  {
                    fieldName: 'resources.tags',
                    filter: { comparison: 'EQUALS', key: 'environment', value: 'sandbox' },
                  },
                ],
              },
            ],
          },
        },
        actions: [
          {
            type: 'FINDING_FIELDS_UPDATE',
            findingFieldsUpdate: {
              statusId: 3, // OCSF: 3 = Suppressed
              comment: 'Suppressed automatically: sandbox resource (tag environment=sandbox).',
            },
          },
        ],
      });
      sandboxRule.addResourceDependency(hub);
    }

    // 4. Email alert for findings of “High” or above that originate in this Region
    const topic = new sns.Topic(this, 'FindingAlerts', {
      displayName: 'Security Hub: new findings High and above',
      enforceSSL: true,
    });
    topic.addSubscription(new subs.EmailSubscription(props.alertEmail));

    const rule = new events.Rule(this, 'CriticalFindings', {
      description: 'Security Hub V2: new findings with severity High or above',
      eventPattern: criticalFindingPattern(this.region),
    });

    rule.addTarget(
      new targets.SnsTopic(topic, {
        message: events.RuleTargetInput.fromText(
          [
            `Security Hub reports a finding (${events.EventField.fromPath('$.detail.findings[0].severity')}).`,
            `Title: ${events.EventField.fromPath('$.detail.findings[0].finding_info.title')}`,
            `Account: ${events.EventField.fromPath('$.detail.findings[0].cloud.account.uid')}`,
            `Region: ${events.EventField.fromPath('$.detail.findings[0].cloud.region')}`,
          ].join('\n'),
        ),
      }),
    );
  }
}
