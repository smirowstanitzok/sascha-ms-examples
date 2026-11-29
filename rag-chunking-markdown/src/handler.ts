// src/handler.ts
// S3 trigger: new Markdown file under docs/ -> chunks as JSON Lines under chunks/
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { S3Event } from "aws-lambda";
import { chunkMarkdown } from "./chunker.ts";
import { buildReport } from "./report.ts";

const s3 = new S3Client({});
const MAX_TOKENS = Number(process.env.MAX_TOKENS ?? 400);
const OVERLAP_TOKENS = Number(process.env.OVERLAP_TOKENS ?? 60);
const MIN_TOKENS = Number(process.env.MIN_TOKENS ?? 60);

export async function handler(event: S3Event): Promise<void> {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    // S3 delivers the key URL-encoded, spaces arrive as "+".
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));

    const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const markdown = (await object.Body?.transformToString("utf-8")) ?? "";

    const chunks = chunkMarkdown(markdown, {
      source: key,
      maxTokens: MAX_TOKENS,
      overlapTokens: OVERLAP_TOKENS,
      minTokens: MIN_TOKENS,
    });
    const report = buildReport(chunks, MAX_TOKENS, MIN_TOKENS);
    console.log(JSON.stringify({ msg: "chunked", key, ...report }));

    const target = key.replace(/^docs\//, "chunks/").replace(/\.md$/, ".jsonl");
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: target,
        Body: chunks.map((c) => JSON.stringify(c)).join("\n"),
        ContentType: "application/x-ndjson",
      }),
    );
  }
}
