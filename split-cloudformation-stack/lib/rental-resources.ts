// lib/rental-resources.ts
import { RemovalPolicy } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

// Stateful resources: table and receipts bucket.
// RETAIN protects the data in case something goes wrong after all.
export function createDataResources(scope: Construct) {
  const bikes = new dynamodb.Table(scope, 'Bikes', {
    partitionKey: { name: 'bikeId', type: dynamodb.AttributeType.STRING },
    billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    removalPolicy: RemovalPolicy.RETAIN,
  });

  const receipts = new s3.Bucket(scope, 'Receipts', {
    blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
    encryption: s3.BucketEncryption.S3_MANAGED,
    removalPolicy: RemovalPolicy.RETAIN,
  });

  return { bikes, receipts };
}

// Stateless resource: the function that books rentals.
export function createRentalFunction(
  scope: Construct,
  bikes: dynamodb.ITable,
  receipts: s3.IBucket,
) {
  const fn = new lambda.Function(scope, 'RentBike', {
    runtime: lambda.Runtime.NODEJS_22_X,
    handler: 'index.handler',
    code: lambda.Code.fromInline(
      'exports.handler = async () => ({ statusCode: 200, body: "ok" });',
    ),
    environment: {
      BIKES_TABLE: bikes.tableName,
      RECEIPTS_BUCKET: receipts.bucketName,
    },
  });

  bikes.grantReadWriteData(fn);
  receipts.grantPut(fn);
  return fn;
}
