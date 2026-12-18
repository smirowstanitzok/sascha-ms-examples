// lib/report-stack.ts
import { CfnOutput, Duration, RemovalPolicy, Stack, TimeZone, type StackProps } from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import * as targets from 'aws-cdk-lib/aws-scheduler-targets';
import type { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';

export class RentalReportStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const bucket = new s3.Bucket(this, 'ReportBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      lifecycleRules: [{ prefix: 'reports/', expiration: Duration.days(30) }],
      removalPolicy: RemovalPolicy.DESTROY, // demo only
      autoDeleteObjects: true, // demo only
    });

    const fn = new NodejsFunction(this, 'MonthlyReportFn', {
      entry: fileURLToPath(new URL('../src/handler.ts', import.meta.url)),
      handler: 'handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.minutes(5),
      environment: { REPORT_BUCKET: bucket.bucketName },
      logGroup: new logs.LogGroup(this, 'MonthlyReportLogs', {
        retention: logs.RetentionDays.TWO_WEEKS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: {
        format: OutputFormat.ESM,
        minify: true,
        sourceMap: true,
        // exceljs is CommonJS and calls require() at runtime
        banner: "import { createRequire } from 'node:module';const require = createRequire(import.meta.url);",
      },
    });
    bucket.grantReadWrite(fn, 'reports/*');

    // On the 1st of every month at 06:00 Berlin time
    new scheduler.Schedule(this, 'MonthlyReportSchedule', {
      schedule: scheduler.ScheduleExpression.cron({
        minute: '0',
        hour: '6',
        day: '1',
        timeZone: TimeZone.EUROPE_BERLIN,
      }),
      target: new targets.LambdaInvoke(fn, { input: scheduler.ScheduleTargetInput.fromObject({}) }),
    });

    new CfnOutput(this, 'FunctionName', { value: fn.functionName });
    new CfnOutput(this, 'BucketName', { value: bucket.bucketName });
  }
}
