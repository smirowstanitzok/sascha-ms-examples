// lib/ticketshop-stack.ts
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { DynamoEventSource, SqsDlq } from 'aws-cdk-lib/aws-lambda-event-sources';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import type { Construct } from 'constructs';
import { DETAIL_TYPE, EVENT_SOURCE } from '../src/concert-event.js';

export class TicketshopStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const bus = new events.EventBus(this, 'TicketshopBus', { eventBusName: 'ticketshop-bus' });

    // Catalog service: source of truth with stream for new images
    const catalogTable = new dynamodb.TableV2(this, 'CatalogTable', {
      partitionKey: { name: 'concertId', type: dynamodb.AttributeType.STRING },
      dynamoStream: dynamodb.StreamViewType.NEW_IMAGE,
      removalPolicy: RemovalPolicy.DESTROY, // demo only
    });

    const fnDefaults = {
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
    };

    const publisher = new NodejsFunction(this, 'Publisher', {
      ...fnDefaults,
      entry: 'src/publisher.ts',
      environment: { BUS_NAME: bus.eventBusName },
    });
    bus.grantPutEventsTo(publisher);

    const publisherDlq = new sqs.Queue(this, 'PublisherDlq', { retentionPeriod: Duration.days(14) });
    publisher.addEventSource(
      new DynamoEventSource(catalogTable, {
        startingPosition: lambda.StartingPosition.TRIM_HORIZON,
        batchSize: 10,
        retryAttempts: 5,
        reportBatchItemFailures: true,
        onFailure: new SqsDlq(publisherDlq),
      }),
    );

    // Booking service: local copy of the concerts
    const copyTable = new dynamodb.TableV2(this, 'ConcertCopyTable', {
      partitionKey: { name: 'concertId', type: dynamodb.AttributeType.STRING },
      removalPolicy: RemovalPolicy.DESTROY, // demo only
    });

    // One DLQ for both cases: delivery failed or function failed after its retries
    const copyDlq = new sqs.Queue(this, 'UpdateCopyDlq', { retentionPeriod: Duration.days(14) });
    const updateCopy = new NodejsFunction(this, 'UpdateCopy', {
      ...fnDefaults,
      entry: 'src/update-copy.ts',
      environment: { COPY_TABLE: copyTable.tableName },
      deadLetterQueue: copyDlq,
    });
    copyTable.grantWriteData(updateCopy);

    new events.Rule(this, 'ConcertUpdatedRule', {
      eventBus: bus,
      eventPattern: { source: [EVENT_SOURCE], detailType: [DETAIL_TYPE] },
      targets: [
        new targets.LambdaFunction(updateCopy, {
          retryAttempts: 10,
          maxEventAge: Duration.hours(2),
          deadLetterQueue: copyDlq,
        }),
      ],
    });

    const checkBooking = new NodejsFunction(this, 'CheckBooking', {
      ...fnDefaults,
      entry: 'src/check-booking.ts',
      environment: { COPY_TABLE: copyTable.tableName },
    });
    copyTable.grantReadData(checkBooking);

    // Archive so that a new consumer can replay past events
    bus.archive('TicketshopArchive', {
      eventPattern: { source: [EVENT_SOURCE] },
      retention: Duration.days(90),
    });
  }
}
