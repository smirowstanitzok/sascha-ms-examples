// lib/bookstore-events-stack.ts
import { CfnOutput, Duration, Stack, type StackProps } from "aws-cdk-lib";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as eventschemas from "aws-cdk-lib/aws-eventschemas";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { SqsDestination } from "aws-cdk-lib/aws-lambda-destinations";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";
import { z } from "zod";
import { DETAIL_TYPE, EVENT_SOURCE, OrderPlacedEnvelope } from "../src/order-placed.js";

export class BookstoreEventsStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const bus = new events.EventBus(this, "OrdersBus", { eventBusName: "bookstore-orders" });

    // Schema registry: the contract as JSON Schema, generated from Zod.
    const registry = new eventschemas.CfnRegistry(this, "Registry", {
      registryName: "bookstore",
      description: "Contracts of the bookstore events",
    });
    const schema = new eventschemas.CfnSchema(this, "OrderPlacedSchema", {
      registryName: registry.attrRegistryName,
      schemaName: `${EVENT_SOURCE}@${DETAIL_TYPE}`,
      type: "JSONSchemaDraft4",
      content: JSON.stringify(z.toJSONSchema(OrderPlacedEnvelope, { target: "draft-04" })),
      description: "OrderPlaced, schemaVersion 2",
    });
    schema.addDependency(registry);

    const fnDefaults = {
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
      bundling: { minify: true },
    };

    const publishOrder = new NodejsFunction(this, "PublishOrder", {
      ...fnDefaults,
      entry: "src/publish-order.ts",
      environment: { EVENT_BUS_NAME: bus.eventBusName },
    });
    bus.grantPutEventsTo(publishOrder);

    // Unreadable events end up here instead of silently disappearing.
    const failed = new sqs.Queue(this, "ShippingFailed", { retentionPeriod: Duration.days(14) });

    const shipping = new NodejsFunction(this, "Shipping", {
      ...fnDefaults,
      entry: "src/shipping.ts",
      retryAttempts: 1,
      onFailure: new SqsDestination(failed),
    });

    // Deliberately no filter on schemaVersion: a new version should fail
    // loudly at the consumer, not get silently stuck at the filter.
    new events.Rule(this, "OrderPlacedToShipping", {
      eventBus: bus,
      eventPattern: { source: [EVENT_SOURCE], detailType: [DETAIL_TYPE] },
      targets: [new targets.LambdaFunction(shipping)],
    });

    // Archive for replays. As long as it holds version 1 events,
    // the upcaster has to stay in the code.
    bus.archive("OrdersArchive", {
      eventPattern: { source: [EVENT_SOURCE] },
      retention: Duration.days(90),
    });

    new CfnOutput(this, "PublishOrderFunction", { value: publishOrder.functionName });
    new CfnOutput(this, "ShippingFunction", { value: shipping.functionName });
    new CfnOutput(this, "FailedQueueUrl", { value: failed.queueUrl });
  }
}
