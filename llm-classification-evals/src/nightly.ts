// src/nightly.ts
import { CloudWatchClient, PutMetricDataCommand } from "@aws-sdk/client-cloudwatch";
import { bedrockClassifier } from "./classifier.js";
import { loadGoldSet, runEval } from "./runEval.js";

const cloudwatch = new CloudWatchClient({});
const root = process.env.LAMBDA_TASK_ROOT ?? ".";

// Runs every night on a schedule and writes the results to CloudWatch as metrics.
export const handler = async () => {
  const examples = loadGoldSet(`${root}/data/goldset.jsonl`);
  const [report] = await runEval(examples, bedrockClassifier(), { concurrency: 4, repeats: 1 });

  const modelId = process.env.MODEL_ID ?? "unknown";
  await cloudwatch.send(
    new PutMetricDataCommand({
      Namespace: "Radwerk/Evals",
      MetricData: [
        { MetricName: "MacroF1", Value: report.macroF1, Unit: "None", Dimensions: [{ Name: "Model", Value: modelId }] },
        { MetricName: "InvalidRate", Value: report.invalidRate, Unit: "None", Dimensions: [{ Name: "Model", Value: modelId }] },
        ...report.perClass.map((c) => ({
          MetricName: "Recall",
          Value: c.recall,
          Unit: "None" as const,
          Dimensions: [{ Name: "Model", Value: modelId }, { Name: "Label", Value: c.label }],
        })),
      ],
    }),
  );

  return { total: report.total, macroF1: report.macroF1, invalidRate: report.invalidRate };
};
