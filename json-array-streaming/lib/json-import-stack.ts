// lib/json-import-stack.ts
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { BlockPublicAccess, Bucket, BucketEncryption, EventType } from 'aws-cdk-lib/aws-s3';
import { LambdaDestination } from 'aws-cdk-lib/aws-s3-notifications';
import type { Construct } from 'constructs';

export class JsonImportStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const bucket = new Bucket(this, 'TicketExports', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      // Example only: the bucket is removed together with the stack
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const importFn = new NodejsFunction(this, 'ImportOrders', {
      entry: 'src/handler.ts',
      handler: 'handler',
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.minutes(5),
      logGroup: new LogGroup(this, 'ImportOrdersLogs', {
        retention: RetentionDays.TWO_WEEKS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: {
        format: OutputFormat.ESM,
        target: 'node24',
        // Some dependencies expect require(), so provide it in the ESM bundle
        banner: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
      },
    });

    bucket.grantRead(importFn, 'incoming/*');
    bucket.grantPut(importFn, 'reports/*');

    bucket.addEventNotification(
      EventType.OBJECT_CREATED,
      new LambdaDestination(importFn),
      { prefix: 'incoming/', suffix: '.json' },
    );
  }
}
