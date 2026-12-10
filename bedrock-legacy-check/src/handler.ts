// src/handler.ts
// Weekly check: which Bedrock models are in use, and are any of them legacy?
import { CloudWatchClient, paginateListMetrics } from '@aws-sdk/client-cloudwatch';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { classify, formatReport, needsAttention, type Finding } from './lifecycle.ts';
import { createBedrockApi, lookupModel } from './lookup.ts';

const cloudWatch = new CloudWatchClient({});
const sns = new SNSClient({});
const bedrockApi = createBedrockApi();

// ListMetrics only returns metrics with data from the last two weeks.
// Models used less often go into EXTRA_MODEL_IDS.
async function usedModelIds(): Promise<string[]> {
  const ids = new Set<string>();
  const pages = paginateListMetrics(
    { client: cloudWatch },
    { Namespace: 'AWS/Bedrock', MetricName: 'Invocations' },
  );
  for await (const page of pages) {
    for (const metric of page.Metrics ?? []) {
      for (const dim of metric.Dimensions ?? []) {
        if (dim.Name === 'ModelId' && dim.Value) ids.add(dim.Value);
      }
    }
  }
  for (const extra of (process.env.EXTRA_MODEL_IDS ?? '').split(',')) {
    if (extra.trim()) ids.add(extra.trim());
  }
  return [...ids].sort();
}

export const handler = async (): Promise<{ checked: number; attention: number }> => {
  const now = new Date();
  const criticalDays = Number(process.env.CRITICAL_DAYS ?? '60');
  const ids = await usedModelIds();

  const findings: Finding[] = [];
  for (const id of ids) {
    findings.push(classify(await lookupModel(bedrockApi, id), now, criticalDays));
  }
  const attention = findings.filter((f) => f.severity !== 'ok');
  console.log(JSON.stringify({ level: 'INFO', checked: ids.length, attention }));

  if (needsAttention(findings) && process.env.TOPIC_ARN) {
    await sns.send(
      new PublishCommand({
        TopicArn: process.env.TOPIC_ARN,
        Subject: `Bedrock: ${attention.length} model(s) need attention`,
        Message: formatReport(findings, now),
      }),
    );
  }
  return { checked: ids.length, attention: attention.length };
};
