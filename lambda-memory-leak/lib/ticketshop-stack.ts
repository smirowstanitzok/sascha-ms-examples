// lib/ticketshop-stack.ts
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Size, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import { BlockPublicAccess, Bucket, BucketEncryption } from 'aws-cdk-lib/aws-s3';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';

export interface TicketshopStackProps extends StackProps {
  variant: 'leaky' | 'fixed';
  heapSnapshotEvery: number;
}

export class TicketshopStack extends Stack {
  constructor(scope: Construct, id: string, props: TicketshopStackProps) {
    super(scope, id, props);

    // Heap snapshots contain everything in memory: private, encrypted, deleted after 3 days
    const snapshots = new Bucket(this, 'HeapSnapshots', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [{ expiration: Duration.days(3) }],
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const entryFile = props.variant === 'leaky' ? 'handler-leaky.ts' : 'handler.ts';
    const quoteFn = new NodejsFunction(this, 'QuoteFunction', {
      entry: fileURLToPath(new URL(`../src/${entryFile}`, import.meta.url)),
      handler: 'handler',
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(10),
      // Room in /tmp for the snapshot file
      ephemeralStorageSize: Size.mebibytes(1024),
      environment: {
        HEAP_SNAPSHOT_EVERY: String(props.heapSnapshotEvery),
        HEAP_SNAPSHOT_BUCKET: snapshots.bucketName,
      },
      bundling: { format: OutputFormat.ESM, sourceMap: true, minify: false },
    });
    snapshots.grantPut(quoteFn);

    const api = new HttpApi(this, 'TicketshopApi');
    api.addRoutes({
      path: '/shows/{showId}/quote',
      methods: [HttpMethod.GET],
      integration: new HttpLambdaIntegration('QuoteIntegration', quoteFn),
    });

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new CfnOutput(this, 'SnapshotBucket', { value: snapshots.bucketName });
    new CfnOutput(this, 'FunctionName', { value: quoteFn.functionName });
  }
}
