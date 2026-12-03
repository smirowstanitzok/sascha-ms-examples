// src/report-handler.ts
// Runs weekly on an EventBridge schedule and sends a summary via SNS.
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import { enabledRegions, scanRegion, sortRows, summarize } from "./inventory.js";

const sns = new SNSClient({});

export const handler = async (): Promise<{ checked: number; open: number }> => {
  const warnDays = Number(process.env.WARN_DAYS ?? 180);
  const regions = process.env.REGIONS ? process.env.REGIONS.split(",") : await enabledRegions();

  const rows = sortRows((await Promise.all(regions.map((r) => scanRegion(r, new Date(), warnDays)))).flat());
  const open = rows.filter((r) => r.status !== "ok" && r.status !== "image");

  if (open.length > 0) {
    const top = open
      .slice(0, 40)
      .map((r) => `${r.status} | ${r.runtime} | ${r.region} | ${r.functionName}:${r.version}`)
      .join("\n");
    await sns.send(
      new PublishCommand({
        TopicArn: process.env.TOPIC_ARN,
        Subject: `Lambda runtimes: ${open.length} function(s)/version(s) need action`,
        Message: `${summarize(rows)}\n\nFirst entries:\n${top}`,
      }),
    );
  }
  console.log(JSON.stringify({ checked: rows.length, open: open.length, regions }));
  return { checked: rows.length, open: open.length };
};
