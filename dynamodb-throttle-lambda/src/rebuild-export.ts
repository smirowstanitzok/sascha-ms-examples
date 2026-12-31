// src/rebuild-export.ts
// The actual work: rewrite the product export of one branch.
import { DynamoDBClient, QueryCommand, type QueryCommandOutput } from '@aws-sdk/client-dynamodb';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export interface ExportMessage {
  branchId: string;
  /** Missing for immediate runs, set for trailing runs. */
  dueAt?: number;
}

const ddb = new DynamoDBClient({});
const s3 = new S3Client({});

export async function rebuildExport(branchId: string): Promise<number> {
  const products: { productId: string; quantity: number }[] = [];
  let startKey: QueryCommandOutput['LastEvaluatedKey'];

  do {
    const page = await ddb.send(
      new QueryCommand({
        TableName: process.env.STOCK_TABLE,
        KeyConditionExpression: 'branchId = :b',
        ExpressionAttributeValues: { ':b': { S: branchId } },
        ExclusiveStartKey: startKey,
      }),
    );
    for (const item of page.Items ?? []) {
      products.push({ productId: item.productId.S!, quantity: Number(item.quantity.N) });
    }
    startKey = page.LastEvaluatedKey;
  } while (startKey);

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.EXPORT_BUCKET,
      Key: `exports/${branchId}.json`,
      ContentType: 'application/json',
      Body: JSON.stringify({ branchId, generatedAt: new Date().toISOString(), products }),
    }),
  );
  return products.length;
}
