// lib/invocation-logging-stack.ts
import { Duration, RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as cr from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';
import { QUERIES } from '../src/queries.js';

export interface InvocationLoggingStackProps extends StackProps {
  /** Log prompts and answers? Default: no */
  logTextData: boolean;
  /** Log retention in days */
  retentionDays: 7 | 14 | 30 | 90;
}

export class InvocationLoggingStack extends Stack {
  constructor(scope: Construct, id: string, props: InvocationLoggingStackProps) {
    super(scope, id, props);

    // 1. Log group with a fixed retention
    const logGroup = new logs.LogGroup(this, 'BedrockInvocationLogs', {
      logGroupName: '/library/bedrock/invocations',
      retention: props.retentionDays as logs.RetentionDays,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // 2. Role that Bedrock uses to write to the log group
    const loggingRole = new iam.Role(this, 'BedrockLoggingRole', {
      assumedBy: new iam.ServicePrincipal('bedrock.amazonaws.com', {
        conditions: {
          StringEquals: { 'aws:SourceAccount': this.account },
          ArnLike: { 'aws:SourceArn': `arn:aws:bedrock:${this.region}:${this.account}:*` },
        },
      }),
    });
    loggingRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['logs:CreateLogStream', 'logs:PutLogEvents'],
        resources: [`${logGroup.logGroupArn}:log-stream:aws/bedrock/modelinvocations`],
      }),
    );

    // 3. Set the logging configuration via the API (CloudFormation has no resource for it)
    const loggingConfig = {
      loggingConfig: {
        cloudWatchConfig: {
          logGroupName: logGroup.logGroupName,
          roleArn: loggingRole.roleArn,
        },
        textDataDeliveryEnabled: props.logTextData,
        imageDataDeliveryEnabled: false,
        embeddingDataDeliveryEnabled: false,
      },
    };

    const putLogging: cr.AwsSdkCall = {
      service: 'Bedrock',
      action: 'PutModelInvocationLoggingConfiguration',
      parameters: loggingConfig,
      physicalResourceId: cr.PhysicalResourceId.of(`bedrock-logging-${this.region}`),
    };

    const loggingSetup = new cr.AwsCustomResource(this, 'BedrockLoggingConfig', {
      onCreate: putLogging,
      onUpdate: putLogging,
      onDelete: {
        service: 'Bedrock',
        action: 'DeleteModelInvocationLoggingConfiguration',
      },
      policy: cr.AwsCustomResourcePolicy.fromStatements([
        new iam.PolicyStatement({
          actions: [
            'bedrock:PutModelInvocationLoggingConfiguration',
            'bedrock:DeleteModelInvocationLoggingConfiguration',
          ],
          resources: ['*'],
        }),
        new iam.PolicyStatement({
          actions: ['iam:PassRole'],
          resources: [loggingRole.roleArn],
        }),
      ]),
      installLatestAwsSdk: false,
    });
    loggingSetup.node.addDependency(loggingRole);

    // 4. Saved queries in Logs Insights
    for (const [name, queryString] of Object.entries(QUERIES)) {
      new logs.CfnQueryDefinition(this, `Query-${name}`, {
        name: `library-ai/${name}`,
        queryString,
        logGroupNames: [logGroup.logGroupName],
      });
    }

    // 5. Sample function that calls Bedrock with requestMetadata
    const recommend = new NodejsFunction(this, 'RecommendationFn', {
      entry: 'lambda/recommend.ts',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      timeout: Duration.seconds(30),
      memorySize: 512,
      environment: {
        MODEL_ID: 'eu.anthropic.claude-haiku-4-5-20251001-v1:0',
        MAX_TOKENS: '800',
        STAGE: 'prod',
      },
    });
    recommend.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      }),
    );
  }
}
