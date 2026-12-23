// lib/bike-rental-stack.ts
import { CfnOutput, RemovalPolicy, Stack, StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';

interface BikeRentalStackProps extends StackProps {
  stage: string;
}

export class BikeRentalStack extends Stack {
  constructor(scope: Construct, id: string, props: BikeRentalStackProps) {
    super(scope, id, props);
    const isProd = props.stage === 'prod';

    // Bikes and their status (available, rented, in repair)
    const bikes = new dynamodb.Table(this, 'Bikes', {
      partitionKey: { name: 'bikeId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: isProd ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
    });

    // Small API: list available bikes
    const listBikes = new nodejs.NodejsFunction(this, 'ListBikes', {
      entry: 'src/list-bikes.ts',
      runtime: lambda.Runtime.NODEJS_22_X,
      environment: { TABLE_NAME: bikes.tableName },
    });
    bikes.grantReadData(listBikes);

    const api = listBikes.addFunctionUrl({
      authType: lambda.FunctionUrlAuthType.NONE,
    });

    // Static status page behind CloudFront: this is where express mode saves the most time
    const site = new s3.Bucket(this, 'Site', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: isProd ? RemovalPolicy.RETAIN : RemovalPolicy.DESTROY,
      autoDeleteObjects: !isProd,
    });

    const cdn = new cloudfront.Distribution(this, 'Cdn', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(site),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      defaultRootObject: 'index.html',
    });

    new CfnOutput(this, 'ApiUrl', { value: api.url });
    new CfnOutput(this, 'SiteUrl', { value: `https://${cdn.distributionDomainName}` });
  }
}
