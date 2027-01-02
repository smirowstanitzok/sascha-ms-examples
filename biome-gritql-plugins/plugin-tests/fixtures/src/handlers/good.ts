import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { mockClient } from "aws-sdk-client-mock";

const db = new DynamoDBClient({});

export const handler = async () => {
  console.info("ok");
  return { db, mockClient };
};
