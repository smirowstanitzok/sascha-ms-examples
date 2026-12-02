// lib/lock-stack.ts
import { Duration, RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb";
import { Rule, Schedule } from "aws-cdk-lib/aws-events";
import { LambdaFunction } from "aws-cdk-lib/aws-events-targets";
import { Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import { Construct } from "constructs";

export class BikeRentalLockStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Deliberately without TTL: the lock record carries the fence counter.
    const table = new Table(this, "LockTable", {
      partitionKey: { name: "pk", type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.DESTROY, // for this example only
    });

    const billingRun = new NodejsFunction(this, "NightlyBilling", {
      entry: "src/billing-run.ts",
      handler: "handler",
      runtime: Runtime.NODEJS_22_X,
      timeout: Duration.minutes(5),
      memorySize: 512,
      environment: { LOCK_TABLE: table.tableName },
    });
    table.grantReadWriteData(billingRun);

    // Every night at 02:15 UTC. A second start (retry, manual invocation)
    // runs into the lock and exits immediately.
    new Rule(this, "NightlySchedule", {
      schedule: Schedule.cron({ minute: "15", hour: "2" }),
      targets: [new LambdaFunction(billingRun, { retryAttempts: 2 })],
    });
  }
}
