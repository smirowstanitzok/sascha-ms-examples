// lib/bike-events-stack.ts
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';

export class BikeEventsStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const functionTimeout = Duration.seconds(30);

    // The DLQ of a FIFO queue must be a FIFO queue itself
    const deadLetterQueue = new sqs.Queue(this, 'BikeEventsDlq', {
      queueName: 'bike-events-dlq.fifo',
      fifo: true,
      retentionPeriod: Duration.days(14),
    });

    const queue = new sqs.Queue(this, 'BikeEventsQueue', {
      queueName: 'bike-events.fifo',
      fifo: true,
      contentBasedDeduplication: false, // we send our own deduplication ID
      deduplicationScope: sqs.DeduplicationScope.MESSAGE_GROUP,
      fifoThroughputLimit: sqs.FifoThroughputLimit.PER_MESSAGE_GROUP_ID, // high throughput mode
      visibilityTimeout: Duration.seconds(functionTimeout.toSeconds() * 6),
      retentionPeriod: Duration.days(4),
      deadLetterQueue: { queue: deadLetterQueue, maxReceiveCount: 5 },
    });

    const table = new dynamodb.TableV2(this, 'BikeStatusTable', {
      partitionKey: { name: 'bikeId', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      removalPolicy: RemovalPolicy.DESTROY, // for the example only
    });

    const consumer = new nodejs.NodejsFunction(this, 'BikeEventsConsumer', {
      entry: 'src/handler.ts',
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: functionTimeout,
      environment: { TABLE_NAME: table.tableName },
      bundling: { format: nodejs.OutputFormat.ESM, minify: true },
    });
    table.grantReadWriteData(consumer);

    consumer.addEventSource(
      new SqsEventSource(queue, {
        batchSize: 10, // maximum for FIFO without provisioned mode
        reportBatchItemFailures: true,
        maxConcurrency: 10, // upper limit, also capped by the number of active groups
      }),
    );

    // Every message in the DLQ means: a bike is stuck
    new cloudwatch.Alarm(this, 'DlqNotEmptyAlarm', {
      metric: deadLetterQueue.metricApproximateNumberOfMessagesVisible({
        period: Duration.minutes(1),
        statistic: 'Maximum',
      }),
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      alarmDescription: 'Messages in the FIFO DLQ: check the affected message group',
    });

    new CfnOutput(this, 'QueueUrl', { value: queue.queueUrl });
    new CfnOutput(this, 'DlqUrl', { value: deadLetterQueue.queueUrl });
    new CfnOutput(this, 'TableName', { value: table.tableName });
  }
}
