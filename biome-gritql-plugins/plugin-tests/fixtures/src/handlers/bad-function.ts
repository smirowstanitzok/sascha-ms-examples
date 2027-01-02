import { SQSClient } from "@aws-sdk/client-sqs";
const legacy = require("aws-sdk");

export async function handler() {
  const queue = new SQSClient({});
  const lazy = await import("aws-sdk");
  return { queue, legacy, lazy };
}
