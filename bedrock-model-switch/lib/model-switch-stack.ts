// lib/model-switch-stack.ts
import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';

// Initial value and emergency model. Later, switch only via the parameter.
const STABLE_MODEL = 'eu.anthropic.claude-sonnet-4-5-20250929-v1:0';

export class ModelSwitchStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const modelParameter = new ssm.StringParameter(this, 'ModelParameter', {
      parameterName: '/bookshop/ai/model',
      description: 'Which Bedrock model the book tip uses (JSON)',
      stringValue: JSON.stringify({ stable: STABLE_MODEL, candidatePercent: 0 }),
    });

    const logGroup = new LogGroup(this, 'BookTipLogs', {
      retention: RetentionDays.TWO_WEEKS,
    });

    const fn = new NodejsFunction(this, 'BookTipFunction', {
      entry: 'src/handler.ts',
      runtime: Runtime.NODEJS_24_X,
      memorySize: 512,
      timeout: Duration.seconds(30),
      logGroup,
      environment: {
        MODEL_PARAM_NAME: modelParameter.parameterName,
        MODEL_PARAM_LABEL: 'live',
        FALLBACK_MODEL_ID: STABLE_MODEL,
      },
    });

    modelParameter.grantRead(fn);

    // Claude models only: inference profiles in this Region and the foundation models
    // in all Regions the EU profile may route to
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: [
          `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/eu.anthropic.claude-*`,
          'arn:aws:bedrock:*::foundation-model/anthropic.claude-*',
        ],
      }),
    );

    const api = new HttpApi(this, 'BookTipApi');
    api.addRoutes({
      path: '/book-tip',
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration('BookTipIntegration', fn),
    });

    new CfnOutput(this, 'ApiUrl', { value: `${api.apiEndpoint}/book-tip` });
    new CfnOutput(this, 'LogGroup', { value: logGroup.logGroupName });
  }
}
