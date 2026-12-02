// src/collect-report.ts
// Runs every 5 minutes: checks open sessions, answers tool calls, stores finished reports.
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { cma, listAllEvents, type SessionEvent } from "./cma-client.ts";
import { getWeeklySales } from "./sales-data.ts";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.JOBS_TABLE!;
const MAX_RUNTIME_MS = 30 * 60 * 1000;

interface Job {
  jobId: string;
  sessionId: string;
  week: string;
  startedAt: string;
}

export async function handler(): Promise<void> {
  // A scan is fine for a handful of jobs. For many jobs: add a GSI on "status".
  const res = await db.send(new ScanCommand({
    TableName: TABLE,
    FilterExpression: "#s = :running",
    ExpressionAttributeNames: { "#s": "status" },
    ExpressionAttributeValues: { ":running": "RUNNING" },
  }));

  for (const job of (res.Items ?? []) as Job[]) {
    try {
      await checkJob(job);
    } catch (err) {
      console.error(`Job ${job.jobId} could not be checked`, err);
    }
  }
}

async function checkJob(job: Job): Promise<void> {
  const session = await cma<{ status: "idle" | "running" | "terminated" }>(
    "GET",
    `sessions/${job.sessionId}`,
  );

  if (session.status === "terminated") return finish(job, "FAILED", "Session was terminated.");

  if (session.status === "running") {
    // Emergency brake: the preview has no session budget, so we limit the runtime ourselves.
    if (Date.now() - Date.parse(job.startedAt) > MAX_RUNTIME_MS) {
      await cma("POST", `sessions/${job.sessionId}/events`, { events: [{ type: "user.interrupt" }] });
      return finish(job, "FAILED", "Time limit exceeded, session interrupted.");
    }
    return; // Agent is still working, check again on the next run.
  }

  // status === "idle": why is the session waiting?
  const events = await listAllEvents(job.sessionId);
  const lastIdle = [...events].reverse().find((e) => e.type === "session.status_idle");
  const reason = lastIdle?.stop_reason?.type;
  if (!reason) return; // No turn has finished yet, for example right after the start.

  if (reason === "requires_action") return answerCustomTools(job, events);
  if (reason === "retries_exhausted") return finish(job, "FAILED", "The service gave up after retries.");

  // end_turn: the last agent message is the report.
  const lastMessage = [...events].reverse().find((e) => e.type === "agent.message");
  const report = (lastMessage?.content ?? [])
    .filter((c) => c.type === "text")
    .map((c) => c.text)
    .join("\n");

  await finish(job, "DONE", report);
  // Delete the session: history and events are removed, the agent stays.
  await cma("DELETE", `sessions/${job.sessionId}`);
}

async function answerCustomTools(job: Job, events: SessionEvent[]): Promise<void> {
  const answered = new Set(
    events.filter((e) => e.type === "user.custom_tool_result").map((e) => e.custom_tool_use_id),
  );
  const open = events.filter((e) => e.type === "agent.custom_tool_use" && !answered.has(e.id));

  const results = open.map((call) => {
    if (call.name === "get_weekly_sales") {
      const week = String(call.input?.week ?? job.week);
      return {
        type: "user.custom_tool_result",
        custom_tool_use_id: call.id,
        content: [{ type: "text", text: JSON.stringify(getWeeklySales(week)) }],
      };
    }
    return {
      type: "user.custom_tool_result",
      custom_tool_use_id: call.id,
      is_error: true,
      content: [{ type: "text", text: `Unknown tool: ${call.name}` }],
    };
  });

  if (results.length > 0) {
    await cma("POST", `sessions/${job.sessionId}/events`, { events: results });
  }
}

async function finish(job: Job, status: "DONE" | "FAILED", result: string): Promise<void> {
  await db.send(new UpdateCommand({
    TableName: TABLE,
    Key: { jobId: job.jobId },
    UpdateExpression: "SET #s = :s, #r = :r, finishedAt = :f",
    ExpressionAttributeNames: { "#s": "status", "#r": "result" },
    ExpressionAttributeValues: { ":s": status, ":r": result, ":f": new Date().toISOString() },
  }));
}
