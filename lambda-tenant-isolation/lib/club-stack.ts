// lib/club-stack.ts
import * as path from "node:path";
import { CfnOutput, Duration, Stack, type StackProps } from "aws-cdk-lib";
import * as apigw from "aws-cdk-lib/aws-apigateway";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { SqsEventSource } from "aws-cdk-lib/aws-lambda-event-sources";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

// Demo values. In production, tenants come from a registry (e.g. DynamoDB).
const KNOWN_TENANTS = "tsv-gruenwald,sc-hafenkante,rv-moorbach";
const DEMO_TOKENS = JSON.stringify({
  "token-gruenwald": "tsv-gruenwald",
  "token-hafenkante": "sc-hafenkante",
});

export class ClubReportStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const common = {
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      loggingFormat: lambda.LoggingFormat.JSON, // tenantId appears in the logs automatically
      bundling: { minify: true, sourceMap: true },
    };

    // 1. Tenant-isolated function. Can only be set at creation time.
    const reportFn = new NodejsFunction(this, "ReportFn", {
      ...common,
      entry: path.join(__dirname, "../src/report.ts"),
      memorySize: 512,
      timeout: Duration.seconds(10),
      tenancyConfig: lambda.TenancyConfig.PER_TENANT,
    });

    // 2. Authorizer: determines the club from the token.
    const authorizerFn = new NodejsFunction(this, "AuthorizerFn", {
      ...common,
      entry: path.join(__dirname, "../src/authorizer.ts"),
      environment: { KNOWN_TENANTS, DEMO_TOKENS },
    });
    const authorizer = new apigw.RequestAuthorizer(this, "ClubAuthorizer", {
      handler: authorizerFn,
      identitySources: [apigw.IdentitySource.header("Authorization")],
      resultsCacheTtl: Duration.minutes(5),
    });

    // 3. REST API: the tenant comes from the authorizer, never from the client.
    const api = new apigw.RestApi(this, "ClubApi", {
      deployOptions: { stageName: "prod", throttlingRateLimit: 20, throttlingBurstLimit: 40 },
    });
    const integration = new apigw.LambdaIntegration(reportFn, {
      requestParameters: {
        "integration.request.header.X-Amz-Tenant-Id": "context.authorizer.tenantId",
      },
    });
    api.root.addResource("report").addMethod("GET", integration, {
      authorizer,
      authorizationType: apigw.AuthorizationType.CUSTOM,
    });

    // 4. Queue + router for asynchronous jobs.
    const dlq = new sqs.Queue(this, "RecalcDlq", { retentionPeriod: Duration.days(14) });
    const queue = new sqs.Queue(this, "RecalcQueue", {
      visibilityTimeout: Duration.seconds(60),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });
    const routerFn = new NodejsFunction(this, "RouterFn", {
      ...common,
      entry: path.join(__dirname, "../src/router.ts"),
      timeout: Duration.seconds(20),
      environment: { KNOWN_TENANTS, REPORT_FUNCTION_NAME: reportFn.functionName },
    });
    routerFn.addEventSource(new SqsEventSource(queue, { batchSize: 10, reportBatchItemFailures: true }));
    reportFn.grantInvoke(routerFn);

    new CfnOutput(this, "ApiUrl", { value: api.urlForPath("/report") });
    new CfnOutput(this, "QueueUrl", { value: queue.queueUrl });
    new CfnOutput(this, "ReportFunctionName", { value: reportFn.functionName });
  }
}
