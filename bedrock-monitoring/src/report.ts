// src/report.ts
// Runs once a week and compares max_tokens with the real answer lengths.
import {
  CloudWatchClient,
  GetMetricDataCommand,
  type MetricDataQuery,
} from '@aws-sdk/client-cloudwatch';
import { SNSClient, PublishCommand } from '@aws-sdk/client-sns';
import { TASKS, type TaskName } from './tasks.js';
import { NAMESPACE, SERVICE } from './metrics.js';
import { recommendMaxTokens, type Recommendation } from './recommend.js';

const cloudwatch = new CloudWatchClient({});
const sns = new SNSClient({});
const WEEK_SECONDS = 7 * 24 * 60 * 60;

function query(id: string, task: string, metric: string, stat: string): MetricDataQuery {
  return {
    Id: id,
    MetricStat: {
      Metric: {
        Namespace: NAMESPACE,
        MetricName: metric,
        Dimensions: [
          { Name: 'Service', Value: SERVICE },
          { Name: 'Task', Value: task },
        ],
      },
      Period: WEEK_SECONDS,
      Stat: stat,
    },
  };
}

export const handler = async (): Promise<Recommendation[]> => {
  const end = new Date();
  const start = new Date(end.getTime() - WEEK_SECONDS * 1000);
  const tasks = Object.keys(TASKS) as TaskName[];

  const queries = tasks.flatMap((task, i) => [
    query(`p99_${i}`, task, 'OutputTokens', 'p99'),
    query(`n_${i}`, task, 'OutputTokens', 'SampleCount'),
    query(`cut_${i}`, task, 'Truncated', 'Sum'),
  ]);

  const result = await cloudwatch.send(
    new GetMetricDataCommand({ MetricDataQueries: queries, StartTime: start, EndTime: end }),
  );
  const value = (id: string) =>
    result.MetricDataResults?.find((r) => r.Id === id)?.Values?.[0];

  const recommendations = tasks.map((task, i) =>
    recommendMaxTokens({
      task,
      currentMaxTokens: TASKS[task].maxTokens,
      p99OutputTokens: value(`p99_${i}`),
      samples: value(`n_${i}`) ?? 0,
      truncated: value(`cut_${i}`) ?? 0,
    }),
  );

  console.log(JSON.stringify({ report: 'max-tokens', recommendations }));

  const changes = recommendations.filter((r) => r.action === 'lower' || r.action === 'raise');
  if (changes.length > 0 && process.env.TOPIC_ARN) {
    const lines = changes.map(
      (r) => `${r.task}: ${r.currentMaxTokens} -> ${r.suggestedMaxTokens} (${r.reason})`,
    );
    await sns.send(
      new PublishCommand({
        TopicArn: process.env.TOPIC_ARN,
        Subject: 'Bedrock: review max_tokens',
        Message: lines.join('\n'),
      }),
    );
  }

  return recommendations;
};
