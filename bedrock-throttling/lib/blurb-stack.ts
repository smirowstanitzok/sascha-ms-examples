// lib/blurb-stack.ts
import { Duration, Stack, type StackProps } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';

export interface BlurbStackProps extends StackProps {
  // ID of a geographic inference profile, e.g. "eu.<model-id>"
  inferenceProfileId: string;
}

export class BlurbStack extends Stack {
  constructor(scope: Construct, id: string, props: BlurbStackProps) {
    super(scope, id, props);

    const dlq = new sqs.Queue(this, 'BlurbDlq', {
      retentionPeriod: Duration.days(14),
    });

    const queue = new sqs.Queue(this, 'BlurbQueue', {
      visibilityTimeout: Duration.minutes(6),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 6 },
    });

    const fn = new NodejsFunction(this, 'BlurbWorker', {
      entry: 'src/handler.ts',
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.minutes(1),
      environment: {
        MODEL_ID: props.inferenceProfileId,
        QUEUE_URL: queue.queueUrl,
        BEDROCK_RETRY_MODE: 'adaptive',
        BEDROCK_MAX_ATTEMPTS: '4',
        AWS_NEW_RETRIES_2026: 'true',
      },
    });

    fn.addEventSource(
      new SqsEventSource(queue, {
        batchSize: 5,
        maxConcurrency: 2,
        reportBatchItemFailures: true,
      }),
    );
    queue.grant(fn, 'sqs:ChangeMessageVisibility');

    // Allow the inference profile and the foundation models in all destination Regions.
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: [
          `arn:aws:bedrock:${this.region}:${this.account}:inference-profile/${props.inferenceProfileId}`,
          'arn:aws:bedrock:*::foundation-model/*',
        ],
      }),
    );
  }
}
