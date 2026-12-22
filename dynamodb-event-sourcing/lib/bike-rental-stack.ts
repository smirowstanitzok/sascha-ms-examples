// lib/bike-rental-stack.ts
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { DynamoEventSource, SqsDlq } from 'aws-cdk-lib/aws-lambda-event-sources';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { HttpApi, HttpMethod } from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import type { Construct } from 'constructs';

const here = path.dirname(fileURLToPath(import.meta.url));

export class BikeRentalStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Event store: immutable events, the stream delivers every new event to the projection
    const events = new dynamodb.TableV2(this, 'BikeEvents', {
      partitionKey: { name: 'streamId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'version', type: dynamodb.AttributeType.NUMBER },
      dynamoStream: dynamodb.StreamViewType.NEW_IMAGE,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.RETAIN, // the history is the most valuable part – never delete it
    });

    // Read model: can be rebuilt from the events at any time, so it may be deleted
    const view = new dynamodb.TableV2(this, 'BikeStatus', {
      partitionKey: { name: 'streamId', type: dynamodb.AttributeType.STRING },
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const common = {
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(10),
      environment: { EVENTS_TABLE: events.tableName, VIEW_TABLE: view.tableName },
    };

    const commandFn = new NodejsFunction(this, 'CommandFn', {
      ...common,
      entry: path.join(here, '../src/handlers/command.ts'),
    });
    events.grantReadWriteData(commandFn);

    const projectionFn = new NodejsFunction(this, 'ProjectionFn', {
      ...common,
      entry: path.join(here, '../src/handlers/projection.ts'),
    });
    events.grantReadData(projectionFn);
    view.grantReadWriteData(projectionFn);

    const dlq = new sqs.Queue(this, 'ProjectionDlq', { retentionPeriod: Duration.days(14) });
    projectionFn.addEventSource(
      new DynamoEventSource(events, {
        startingPosition: lambda.StartingPosition.TRIM_HORIZON,
        batchSize: 50,
        retryAttempts: 5,
        bisectBatchOnError: true,
        reportBatchItemFailures: true,
        onFailure: new SqsDlq(dlq),
      }),
    );

    const api = new HttpApi(this, 'BikeApi');
    api.addRoutes({
      path: '/bikes/{bikeId}/{action}',
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration('CommandIntegration', commandFn),
    });

    new CfnOutput(this, 'ApiUrl', { value: api.apiEndpoint });
    new CfnOutput(this, 'ViewTable', { value: view.tableName });
  }
}
