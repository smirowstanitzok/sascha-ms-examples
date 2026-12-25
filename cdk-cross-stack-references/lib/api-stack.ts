// lib/api-stack.ts
import { Duration, Stack, StackProps } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';

interface BakeryApiStackProps extends StackProps {
  ordersTable: dynamodb.ITableV2;
  receiptsBucket: s3.IBucket;
}

export class BakeryApiStack extends Stack {
  constructor(scope: Construct, id: string, props: BakeryApiStackProps) {
    super(scope, id, props);

    const placeOrder = new lambda.Function(this, 'PlaceOrder', {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler: 'index.handler',
      timeout: Duration.seconds(10),
      code: lambda.Code.fromInline(
        'exports.handler = async () => ({ statusCode: 202, body: "Order accepted" });',
      ),
      environment: {
        ORDERS_TABLE: props.ordersTable.tableName,
        RECEIPTS_BUCKET: props.receiptsBucket.bucketName,
      },
    });

    props.ordersTable.grantReadWriteData(placeOrder);
    props.receiptsBucket.grantPut(placeOrder);
  }
}
