// lib/ticket-lookup-stack.ts
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import { HttpApi, HttpMethod } from "aws-cdk-lib/aws-apigatewayv2";
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations";
import { AttributeType, Billing, TableV2 } from "aws-cdk-lib/aws-dynamodb";
import { Architecture, Runtime } from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";

export class TicketLookupStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const tickets = new TableV2(this, "Tickets", {
      partitionKey: { name: "ticketCode", type: AttributeType.STRING },
      billing: Billing.onDemand(),
      // Demo only: the table is deleted together with the stack
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const lookupFn = new NodejsFunction(this, "LookupTickets", {
      entry: "src/handler.ts",
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(10),
      logGroup: new LogGroup(this, "LookupLogs", {
        retention: RetentionDays.TWO_WEEKS,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      environment: { TABLE_NAME: tickets.tableName },
      bundling: { format: OutputFormat.ESM, minify: true },
    });

    // Includes dynamodb:BatchGetItem, GetItem, Query and Scan, but no write access
    tickets.grantReadData(lookupFn);

    const api = new HttpApi(this, "TicketApi");
    api.addRoutes({
      path: "/tickets/lookup",
      methods: [HttpMethod.POST],
      integration: new HttpLambdaIntegration("LookupIntegration", lookupFn),
    });

    new CfnOutput(this, "ApiUrl", { value: api.apiEndpoint });
    new CfnOutput(this, "TableName", { value: tickets.tableName });
  }
}
