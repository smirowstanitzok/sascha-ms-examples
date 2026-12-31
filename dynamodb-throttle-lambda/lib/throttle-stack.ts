// lib/throttle-stack.ts
// Tables, queue, bucket and both functions for the throttled export.
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { SqsEventSource } from 'aws-cdk-lib/aws-lambda-event-sources';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';

const WINDOW_SECONDS = 60;

export class BakeryThrottleStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const stockTable = new dynamodb.TableV2(this, 'StockTable', {
      partitionKey: { name: 'branchId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'productId', type: dynamodb.AttributeType.STRING },
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const throttleTable = new dynamodb.TableV2(this, 'ThrottleTable', {
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const exportBucket = new s3.Bucket(this, 'ExportBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const deadLetterQueue = new sqs.Queue(this, 'ExportDlq', {
      retentionPeriod: Duration.days(14),
    });

    const functionTimeout = Duration.seconds(30);
    const exportQueue = new sqs.Queue(this, 'ExportQueue', {
      // At least six times the timeout of the consuming function.
      visibilityTimeout: Duration.seconds(functionTimeout.toSeconds() * 6),
      deadLetterQueue: { queue: deadLetterQueue, maxReceiveCount: 5 },
    });

    const common = {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: functionTimeout,
      environment: {
        STOCK_TABLE: stockTable.tableName,
        THROTTLE_TABLE: throttleTable.tableName,
        EXPORT_BUCKET: exportBucket.bucketName,
        EXPORT_QUEUE_URL: exportQueue.queueUrl,
        WINDOW_SECONDS: String(WINDOW_SECONDS),
      },
    };

    const onStockChange = new NodejsFunction(this, 'OnStockChange', {
      ...common,
      entry: 'src/on-stock-change.ts',
    });
    stockTable.grantWriteData(onStockChange);
    throttleTable.grantReadWriteData(onStockChange);
    exportQueue.grantSendMessages(onStockChange);

    new events.Rule(this, 'StockChangedRule', {
      eventPattern: { source: ['bakery.till'], detailType: ['StockChanged'] },
      targets: [new targets.LambdaFunction(onStockChange, { retryAttempts: 2 })],
    });

    const onExportMessage = new NodejsFunction(this, 'OnExportMessage', {
      ...common,
      entry: 'src/on-export-message.ts',
    });
    stockTable.grantReadData(onExportMessage);
    throttleTable.grantReadWriteData(onExportMessage);
    exportBucket.grantPut(onExportMessage);
    onExportMessage.addEventSource(
      new SqsEventSource(exportQueue, { batchSize: 10, reportBatchItemFailures: true }),
    );
  }
}
