// src/cost-report.ts
// Lambda handler: fetches the costs of the last 14 days from Cost Explorer and sends the weekly comparison via SNS.
import { CostExplorerClient, GetCostAndUsageCommand } from '@aws-sdk/client-cost-explorer';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { compareWeeks, formatReport, parseTagKey, type ServiceCost } from './report';

// Cost Explorer only has one endpoint in us-east-1 – no matter which region the Lambda runs in.
const ce = new CostExplorerClient({ region: 'us-east-1' });
const sns = new SNSClient({});

const TEAM = process.env.TEAM_TAG_VALUE ?? 'bike-rental';
const TOPIC_ARN = process.env.REPORT_TOPIC_ARN ?? '';

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

export function lastTwoWeeks(today: Date): { start: string; middle: string; end: string } {
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const middle = new Date(end.getTime() - 7 * 86_400_000);
  const start = new Date(end.getTime() - 14 * 86_400_000);
  return { start: isoDate(start), middle: isoDate(middle), end: isoDate(end) };
}

export const handler = async (): Promise<string> => {
  const { start, middle, end } = lastTwoWeeks(new Date());

  // A single call (costs 0.01 USD): 14 days, daily, filtered by team, grouped by service tag.
  const result = await ce.send(
    new GetCostAndUsageCommand({
      TimePeriod: { Start: start, End: end }, // End is exclusive: today's incomplete day is left out
      Granularity: 'DAILY',
      Metrics: ['UnblendedCost'],
      Filter: { Tags: { Key: 'team', Values: [TEAM], MatchOptions: ['EQUALS'] } },
      GroupBy: [{ Type: 'TAG', Key: 'service' }],
    }),
  );

  const previous: ServiceCost[] = [];
  const current: ServiceCost[] = [];
  for (const day of result.ResultsByTime ?? []) {
    const target = (day.TimePeriod?.Start ?? '') < middle ? previous : current;
    for (const group of day.Groups ?? []) {
      target.push({
        service: parseTagKey(group.Keys?.[0] ?? ''),
        amount: Number(group.Metrics?.UnblendedCost?.Amount ?? 0),
      });
    }
  }

  const report = formatReport(TEAM, compareWeeks(previous, current));
  console.log(report);

  if (TOPIC_ARN) {
    await sns.send(new PublishCommand({ TopicArn: TOPIC_ARN, Subject: `Cost check ${TEAM}`, Message: report }));
  }
  return report;
};
