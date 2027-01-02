// cdk/masking-stack.ts
import { App, Duration, RemovalPolicy, Stack, type StackProps } from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs";
import * as logs from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";

export class LibraryAssistantStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const auditLogGroup = new logs.LogGroup(this, "PiiAuditLogGroup", {
      logGroupName: "/aws/vendedlogs/library-assistant-pii-audit",
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const dataProtectionPolicy = new logs.DataProtectionPolicy({
      name: "library-assistant-pii",
      description: "Masks personal data in the logs of the library assistant",
      identifiers: [
        logs.DataIdentifier.EMAILADDRESS,
        new logs.DataIdentifier("PhoneNumber-DE"),
        logs.DataIdentifier.ADDRESS,
        new logs.DataIdentifier("BankAccountNumber-DE"),
        new logs.CustomDataIdentifier("LibraryCardNumber", "BIB-\\d{8}"),
        new logs.CustomDataIdentifier("IbanDe", "DE\\d{2} ?\\d{4} ?\\d{4} ?\\d{4} ?\\d{4} ?\\d{2}"),
      ],
      logGroupAuditDestination: auditLogGroup,
    });

    const askLogGroup = new logs.LogGroup(this, "AskLogGroup", {
      retention: logs.RetentionDays.TWO_WEEKS,
      dataProtectionPolicy,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const ask = new NodejsFunction(this, "Ask", {
      entry: "src/ask.ts",
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      timeout: Duration.seconds(20),
      logGroup: askLogGroup,
      environment: { MODEL_ID: "eu.amazon.nova-lite-v1:0", LOG_PROMPTS: "false" },
    });
    ask.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["bedrock:InvokeModel"],
        resources: [
          "arn:aws:bedrock:*::foundation-model/*",
          `arn:aws:bedrock:*:${this.account}:inference-profile/*`,
        ],
      }),
    );

    new cloudwatch.Alarm(this, "PiiFindingsAlarm", {
      metric: new cloudwatch.Metric({
        namespace: "AWS/Logs",
        metricName: "LogEventsWithFindings",
        statistic: "Sum",
        period: Duration.minutes(5),
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    new iam.ManagedPolicy(this, "UnmaskAskLogsPolicy", {
      description: "Allows viewing unmasked log events of the ask function",
      statements: [new iam.PolicyStatement({ actions: ["logs:Unmask"], resources: [askLogGroup.logGroupArn] })],
    });
  }
}

const app = new App();
new LibraryAssistantStack(app, "LibraryAssistant", { env: { region: "eu-central-1" } });
app.synth();
