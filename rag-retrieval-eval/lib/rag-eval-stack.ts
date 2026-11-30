// lib/rag-eval-stack.ts
import { Duration, Stack, type StackProps } from "aws-cdk-lib";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as lambda from "aws-cdk-lib/aws-lambda";
import { NodejsFunction, OutputFormat } from "aws-cdk-lib/aws-lambda-nodejs";
import * as logs from "aws-cdk-lib/aws-logs";
import type { Construct } from "constructs";

export class RagEvalStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const evalFn = new NodejsFunction(this, "RetrievalEvalFn", {
      entry: "src/handler.ts",
      runtime: lambda.Runtime.NODEJS_24_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.minutes(2),
      environment: { EVAL_K: "3", CHUNK_SIZE: "300" },
      logGroup: new logs.LogGroup(this, "RetrievalEvalLogs", { retention: logs.RetentionDays.TWO_WEEKS }),
      bundling: { format: OutputFormat.ESM, target: "node24", minify: true },
    });

    // Every night at 3am UTC: knowledge base and index change, so you measure regularly.
    new events.Rule(this, "NightlyEval", {
      schedule: events.Schedule.cron({ minute: "0", hour: "3" }),
      targets: [new targets.LambdaFunction(evalFn)],
    });

    const recall = new cloudwatch.Metric({
      namespace: "RagEval",
      metricName: "RecallAtK",
      dimensionsMap: { Retriever: "bike-rental-help" },
      statistic: "Minimum",
      period: Duration.days(1),
    });

    new cloudwatch.Alarm(this, "RecallDropped", {
      metric: recall,
      threshold: 0.85,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      evaluationPeriods: 1,
      // No data point means the evaluation did not run at all. That is worth an alarm too.
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
      alarmDescription: "Recall@3 of the RAG search dropped below 0.85",
    });
  }
}
