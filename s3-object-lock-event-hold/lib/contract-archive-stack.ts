// lib/contract-archive-stack.ts
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

export interface ContractArchiveProps extends StackProps {
  lockMode: "GOVERNANCE" | "COMPLIANCE";
  holdDays: number;
}

export class ContractArchiveStack extends Stack {
  constructor(scope: Construct, id: string, props: ContractArchiveProps) {
    super(scope, id, props);
    const { lockMode, holdDays } = props;

    // 1. Bucket with versioning and Object Lock
    const archive = new s3.Bucket(this, "ContractArchive", {
      versioned: true,
      objectLockEnabled: true,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // 2. Default for all new versions: event hold with a fixed duration
    const cfnArchive = archive.node.defaultChild as s3.CfnBucket;
    cfnArchive.objectLockConfiguration = {
      objectLockEnabled: "Enabled",
      rule: { defaultRetention: { mode: lockMode, defaultEventHold: { days: holdDays } } },
    };

    // 3. Guardrails in the bucket: no shorter duration, no other mode, no fixed date on upload
    const objects = archive.arnForObjects("*");
    archive.addToResourcePolicy(new iam.PolicyStatement({
      sid: "DenyShortEventHold",
      effect: iam.Effect.DENY,
      principals: [new iam.AnyPrincipal()],
      actions: ["s3:PutObject", "s3:PutObjectRetention"],
      resources: [objects],
      conditions: { NumericLessThan: { "s3:object-lock-event-hold-duration-days": String(holdDays) } },
    }));
    archive.addToResourcePolicy(new iam.PolicyStatement({
      sid: "DenyOtherLockMode",
      effect: iam.Effect.DENY,
      principals: [new iam.AnyPrincipal()],
      actions: ["s3:PutObject", "s3:PutObjectRetention"],
      resources: [objects],
      conditions: { StringNotEqualsIfExists: { "s3:object-lock-mode": lockMode } },
    }));
    archive.addToResourcePolicy(new iam.PolicyStatement({
      sid: "DenyFixedDateOnUpload",
      effect: iam.Effect.DENY,
      principals: [new iam.AnyPrincipal()],
      actions: ["s3:PutObject"],
      resources: [objects],
      conditions: { Null: { "s3:object-lock-retain-until-date": "false" } },
    }));

    // 4. Two functions with separate permissions
    const common = {
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
      environment: { BUCKET_NAME: archive.bucketName, LOCK_MODE: lockMode, HOLD_DAYS: String(holdDays) },
      bundling: {
        format: OutputFormat.ESM,
        target: "node24",
        minify: true,
        // Bundle our own SDK: the event hold fields only exist in newer versions.
        bundleAwsSDK: true,
        banner: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
      },
    };

    const storeFn = new NodejsFunction(this, "StoreContractFn", { ...common, entry: "src/store-contract.ts" });
    storeFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ["s3:PutObject", "s3:PutObjectRetention"],
      resources: [objects],
    }));
    // The store function may set a hold, but never release it.
    storeFn.addToRolePolicy(new iam.PolicyStatement({
      effect: iam.Effect.DENY,
      actions: ["s3:PutObjectRetention"],
      resources: [objects],
      conditions: { StringEquals: { "s3:object-lock-event-hold": "OFF" } },
    }));

    const releaseFn = new NodejsFunction(this, "ReleaseHoldFn", { ...common, entry: "src/release-hold.ts" });
    releaseFn.addToRolePolicy(new iam.PolicyStatement({
      actions: ["s3:GetObject", "s3:GetObjectRetention", "s3:PutObjectRetention"],
      resources: [objects],
    }));
    // The release function must not set a new hold.
    releaseFn.addToRolePolicy(new iam.PolicyStatement({
      effect: iam.Effect.DENY,
      actions: ["s3:PutObjectRetention"],
      resources: [objects],
      conditions: { StringEquals: { "s3:object-lock-event-hold": "ON" } },
    }));

    // 5. Events from the contract system
    const bus = new events.EventBus(this, "ContractBus", { eventBusName: "radwerk-contracts" });
    const dlq = new sqs.Queue(this, "ContractEventsDlq", { retentionPeriod: Duration.days(14) });

    new events.Rule(this, "OnContractSigned", {
      eventBus: bus,
      eventPattern: { source: ["radwerk.contracts"], detailType: ["ContractSigned"] },
      targets: [new targets.LambdaFunction(storeFn, { deadLetterQueue: dlq, retryAttempts: 4 })],
    });
    new events.Rule(this, "OnContractEnded", {
      eventBus: bus,
      eventPattern: { source: ["radwerk.contracts"], detailType: ["ContractEnded"] },
      targets: [new targets.LambdaFunction(releaseFn, { deadLetterQueue: dlq, retryAttempts: 4 })],
    });

    new CfnOutput(this, "ArchiveBucketName", { value: archive.bucketName });
  }
}
