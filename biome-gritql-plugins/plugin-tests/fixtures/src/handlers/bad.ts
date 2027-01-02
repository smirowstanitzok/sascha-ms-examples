import AWS from "aws-sdk";
import { SNS } from "aws-sdk/clients/sns";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";

export const handler = async () => {
  const db = new DynamoDBClient({});
  console.log("Rental", { db, AWS, SNS });
};
