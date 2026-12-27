// src/before/borrow-book-xray.ts
// The old version with the AWS X-Ray SDK - only here for comparison.
import AWSXRay from 'aws-xray-sdk-core';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

// Every AWS SDK client had to be wrapped by hand
const ddb = DynamoDBDocumentClient.from(AWSXRay.captureAWSv3Client(new DynamoDBClient({})));

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  const { memberId, bookId } = JSON.parse(event.body ?? '{}') as { memberId: string; bookId: string };

  const subsegment = AWSXRay.getSegment()?.addNewSubsegment('borrow-book');
  subsegment?.addAnnotation('book_id', bookId);
  subsegment?.addMetadata('member_id', memberId);
  try {
    await ddb.send(
      new PutCommand({
        TableName: process.env.LOANS_TABLE,
        Item: { bookId, memberId, borrowedAt: new Date().toISOString() },
        ConditionExpression: 'attribute_not_exists(bookId)',
      }),
    );
    return { statusCode: 201, body: JSON.stringify({ bookId, memberId }) };
  } catch (err) {
    subsegment?.addError(err as Error);
    throw err;
  } finally {
    subsegment?.close();
  }
};
