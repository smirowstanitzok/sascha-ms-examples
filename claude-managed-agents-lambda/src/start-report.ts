// src/start-report.ts
// Called by EventBridge Scheduler: creates the job, starts the session, sends the task.
import { DynamoDBClient, ConditionalCheckFailedException } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { cma } from "./cma-client.ts";
import { isoWeek } from "./sales-data.ts";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE = process.env.JOBS_TABLE!;
const AGENT_ID = process.env.AGENT_ID!;
const RUNTIME_ARN = process.env.RUNTIME_ARN!;

export async function handler(): Promise<{ jobId: string; sessionId?: string; skipped?: boolean }> {
  const week = isoWeek(new Date());
  const jobId = `weekly-report#${week}`;

  // 1. Create the job first. If the scheduler invokes twice, the condition fails
  //    and we do not start a second session (session creates are not idempotent).
  try {
    await db.send(new PutCommand({
      TableName: TABLE,
      Item: {
        jobId,
        status: "STARTING",
        week,
        startedAt: new Date().toISOString(),
        expiresAt: Math.floor(Date.now() / 1000) + 30 * 86_400,
      },
      ConditionExpression: "attribute_not_exists(jobId)",
    }));
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) return { jobId, skipped: true };
    throw err;
  }

  // 2. Create the session. No container starts yet.
  const session = await cma<{ id: string }>("POST", "sessions", {
    agent: AGENT_ID,
    environment_id: RUNTIME_ARN,
    title: `Weekly report ${week}`,
    metadata: { job: jobId },
  });

  await db.send(new UpdateCommand({
    TableName: TABLE,
    Key: { jobId },
    UpdateExpression: "SET #s = :s, sessionId = :id",
    ExpressionAttributeNames: { "#s": "status" },
    ExpressionAttributeValues: { ":s": "RUNNING", ":id": session.id },
  }));

  // 3. Send the task. The response comes back immediately; the agent keeps working asynchronously.
  await cma("POST", `sessions/${session.id}/events`, {
    events: [{
      type: "user.message",
      content: [{
        type: "text",
        text: `Create the weekly report for ${week}. Get the figures with get_weekly_sales.`,
      }],
    }],
  });

  return { jobId, sessionId: session.id };
}
