// lib/library-stack.ts
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as athena from 'aws-cdk-lib/aws-athena';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import type { Construct } from 'constructs';

const DATABASE = 'library';

export class LibraryStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // The Parquet files of the "loans" table live here.
    const data = new s3.Bucket(this, 'Data', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Workgroup with the DuckDB engine and a DPU cap.
    // Results go to managed query results, no result bucket needed.
    const workgroup = new athena.CfnWorkGroup(this, 'Workgroup', {
      name: 'library-duckdb',
      recursiveDeleteOption: true,
      workGroupConfiguration: {
        engineVersion: { selectedEngineVersion: 'DuckDB' },
        engineConfiguration: {
          classifications: [
            {
              name: 'athena-execution-properties',
              properties: { 'min-dpu-count': '0.25', 'max-dpu-count': '4' },
            },
          ],
        },
        enforceWorkGroupConfiguration: true,
        publishCloudWatchMetricsEnabled: true,
      },
    });

    const fn = new NodejsFunction(this, 'TopCategories', {
      entry: 'src/loans.ts',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(30),
      environment: { WORKGROUP: workgroup.name, DATABASE },
      // Bundle the SDK: the SDK in the runtime may not know new fields
      // such as DpuConsumedInMillis yet.
      bundling: { externalModules: [], minify: true },
    });

    const arn = (service: string, resource: string) =>
      Stack.of(this).formatArn({ service, resource });

    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: [
          'athena:StartQueryExecution',
          'athena:GetQueryExecution',
          'athena:GetQueryResults',
          'athena:StopQueryExecution',
        ],
        resources: [arn('athena', `workgroup/${workgroup.name}`)],
      }),
    );
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['glue:GetDatabase', 'glue:GetTable', 'glue:GetPartitions'],
        resources: [
          arn('glue', 'catalog'),
          arn('glue', `database/${DATABASE}`),
          arn('glue', `table/${DATABASE}/*`),
        ],
      }),
    );
    data.grantRead(fn);

    new CfnOutput(this, 'DataBucket', { value: data.bucketName });
    new CfnOutput(this, 'FunctionName', { value: fn.functionName });
  }
}
