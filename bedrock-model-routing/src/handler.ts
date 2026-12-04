// src/handler.ts
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import type { AskRequest } from "./classify.ts";
import { routeAndAsk, type ConverseFn } from "./router.ts";

const client = new BedrockRuntimeClient({});
const converse: ConverseFn = (input) => client.send(new ConverseCommand(input));

const config = {
  models: {
    light: process.env.LIGHT_MODEL_ID ?? "",
    heavy: process.env.HEAVY_MODEL_ID ?? "",
  },
  maxTokens: Number(process.env.MAX_TOKENS ?? "1024"),
};

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let req: AskRequest;
  try {
    req = JSON.parse(event.body ?? "{}");
  } catch {
    return json(400, { message: "Body is not valid JSON" });
  }
  if (typeof req.prompt !== "string" || req.prompt.trim() === "") {
    return json(400, { message: "prompt is missing" });
  }

  const result = await routeAndAsk(req, { ...config, expectJson: req.task === "extract" }, converse);

  // One log line in Embedded Metric Format: CloudWatch turns it into metrics per tier
  console.log(
    JSON.stringify({
      _aws: {
        Timestamp: Date.now(),
        CloudWatchMetrics: [
          {
            Namespace: "ModelRouting",
            Dimensions: [["FinalTier"]],
            Metrics: [
              { Name: "Escalations", Unit: "Count" },
              { Name: "OutputTokens", Unit: "Count" },
            ],
          },
        ],
      },
      FinalTier: result.finalTier,
      Escalations: result.attempts.length - 1,
      OutputTokens: result.attempts.reduce((sum, a) => sum + (a.outputTokens ?? 0), 0),
      reasons: result.reasons,
      attempts: result.attempts,
    }),
  );

  return json(200, { answer: result.answer, tier: result.finalTier, attempts: result.attempts });
}
