// src/handler.ts
import { randomUUID } from 'node:crypto';
import { HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';

const s3 = new S3Client({});
const bucket = process.env.PHOTO_BUCKET ?? '';

interface DamagePhotoRequest {
  bikeId: string;
  imageBase64: string;
}

export async function uploadDamagePhoto(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  const body = JSON.parse(event.body ?? '{}') as Partial<DamagePhotoRequest>;
  if (!body.bikeId || !body.imageBase64) {
    return { statusCode: 400, body: JSON.stringify({ message: 'bikeId and imageBase64 are required' }) };
  }

  const key = `damage-photos/${body.bikeId}/${randomUUID()}.jpg`;

  // No StorageClass here on purpose: the bucket default decides.
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: Buffer.from(body.imageBase64, 'base64'),
      ContentType: 'image/jpeg',
    }),
  );

  // HeadObject only returns StorageClass for classes other than STANDARD.
  const head = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));

  return {
    statusCode: 201,
    body: JSON.stringify({ key, storageClass: head.StorageClass ?? 'STANDARD' }),
  };
}
