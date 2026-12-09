// lib/tenant-files-stack.ts
import * as path from 'node:path';
import { CfnOutput, Duration, RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import { CorsHttpMethod, HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

export interface TenantFilesStackProps extends StackProps {
  jwtIssuer: string;
  jwtAudience: string;
  webOrigin: string;
}

// At request time IAM replaces the variable with the session tag.
// Single quotes: TypeScript must not interpolate anything here.
const TENANT_PATH = 'tenants/${aws:PrincipalTag/tenantId}';

export class TenantFilesStack extends Stack {
  constructor(scope: Construct, id: string, props: TenantFilesStackProps) {
    super(scope, id, props);

    const bucket = new s3.Bucket(this, 'ClubFiles', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      cors: [
        {
          allowedMethods: [s3.HttpMethods.GET, s3.HttpMethods.PUT],
          allowedOrigins: [props.webOrigin],
          allowedHeaders: ['*'],
          maxAge: 3000,
        },
      ],
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const fn = new NodejsFunction(this, 'FilesApiFn', {
      entry: path.join(__dirname, '../src/handler.ts'),
      runtime: lambda.Runtime.NODEJS_22_X,
      memorySize: 512,
      timeout: Duration.seconds(10),
      environment: { BUCKET_NAME: bucket.bucketName },
    });

    // The data role: only it may access the bucket, and only with a session tag.
    const dataRole = new iam.Role(this, 'TenantDataRole', {
      description: 'Access to exactly one tenant folder per session',
      maxSessionDuration: Duration.hours(1),
      assumedBy: new iam.ArnPrincipal(fn.role!.roleArn)
        .withConditions({
          Null: { 'aws:RequestTag/tenantId': 'false' },
          'ForAllValues:StringEquals': { 'aws:TagKeys': ['tenantId'] },
        })
        .withSessionTags(),
    });

    dataRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'TenantObjects',
        actions: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
        resources: [bucket.arnForObjects(`${TENANT_PATH}/*`)],
      }),
    );
    dataRole.addToPolicy(
      new iam.PolicyStatement({
        sid: 'TenantListing',
        actions: ['s3:ListBucket'],
        resources: [bucket.bucketArn],
        conditions: { StringLike: { 's3:prefix': [`${TENANT_PATH}/*`] } },
      }),
    );

    // The function itself gets no S3 access, only the right
    // to assume the data role with a tag.
    fn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['sts:AssumeRole', 'sts:TagSession'],
        resources: [dataRole.roleArn],
      }),
    );
    fn.addEnvironment('TENANT_DATA_ROLE_ARN', dataRole.roleArn);

    const api = new HttpApi(this, 'FilesApi', {
      defaultAuthorizer: new HttpJwtAuthorizer('ClubJwt', props.jwtIssuer, {
        jwtAudience: [props.jwtAudience],
      }),
      corsPreflight: {
        allowOrigins: [props.webOrigin],
        allowMethods: [CorsHttpMethod.GET, CorsHttpMethod.POST],
        allowHeaders: ['authorization', 'content-type'],
      },
    });
    const integration = new HttpLambdaIntegration('FilesIntegration', fn);
    api.addRoutes({ path: '/files', methods: [HttpMethod.GET], integration });
    api.addRoutes({ path: '/files/{name}/upload-url', methods: [HttpMethod.POST], integration });
    api.addRoutes({ path: '/files/{name}/download-url', methods: [HttpMethod.GET], integration });

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new CfnOutput(this, 'BucketName', { value: bucket.bucketName });
  }
}
