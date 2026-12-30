// src/audit.ts
// Reads all public channels via the Slack Web API and checks them against the convention
import { checkChannel, type ChannelInfo, type Finding } from "./channel-rules.js";

interface SlackChannel {
  name: string;
  created: number; // Unix time in seconds
  num_members?: number;
  purpose?: { value: string };
}

interface ListResponse {
  ok: boolean;
  error?: string;
  channels?: SlackChannel[];
  response_metadata?: { next_cursor?: string };
}

async function listPublicChannels(token: string): Promise<ChannelInfo[]> {
  const result: ChannelInfo[] = [];
  let cursor = "";

  do {
    const body = new URLSearchParams({
      types: "public_channel",
      exclude_archived: "true",
      limit: "200",
    });
    if (cursor) body.set("cursor", cursor);

    const res = await fetch("https://slack.com/api/conversations.list", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const data = (await res.json()) as ListResponse;
    if (!data.ok) throw new Error(`Slack API error: ${data.error}`);

    for (const c of data.channels ?? []) {
      result.push({
        name: c.name,
        purpose: c.purpose?.value ?? "",
        numMembers: c.num_members ?? 0,
        createdAt: new Date(c.created * 1000),
      });
    }
    cursor = data.response_metadata?.next_cursor ?? "";
  } while (cursor);

  return result;
}

async function main(): Promise<void> {
  const token = process.env.SLACK_TOKEN;
  if (!token) {
    console.error("Please set SLACK_TOKEN (bot token with the channels:read scope).");
    process.exit(1);
  }

  const channels = await listPublicChannels(token);
  const now = new Date();
  const findings: Finding[] = channels.flatMap((c) => checkChannel(c, now));

  console.log(`${channels.length} channels checked, ${findings.length} findings.\n`);
  for (const f of findings) {
    console.log(`#${f.channel.padEnd(30)} [${f.rule}] ${f.message}`);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
