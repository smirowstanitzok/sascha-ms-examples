// src/handler.ts
// HTTP API for the club file store: list files, upload and download links.
import {
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { assertTenantId, InvalidInputError, objectKey, tenantPrefix } from './keys';
import { credentialsForTenant } from './tenant-credentials';

const BUCKET = process.env.BUCKET_NAME ?? '';
const URL_TTL_SECONDS = 300;

const json = (statusCode: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  try {
    // The tenant ID comes from the validated JWT, never from path or body.
    const tenantId = assertTenantId(event.requestContext.authorizer.jwt.claims['tenant_id']);
    const s3 = new S3Client({ credentials: await credentialsForTenant(tenantId) });

    switch (event.routeKey) {
      case 'GET /files': {
        const prefix = tenantPrefix(tenantId);
        const out = await s3.send(
          new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, MaxKeys: 100 }),
        );
        const files = (out.Contents ?? []).map((o) => ({
          name: (o.Key ?? '').slice(prefix.length),
          size: o.Size,
          lastModified: o.LastModified,
        }));
        return json(200, { files });
      }
      case 'POST /files/{name}/upload-url': {
        const key = objectKey(tenantId, event.pathParameters?.name);
        const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key }), {
          expiresIn: URL_TTL_SECONDS,
        });
        return json(200, { url, expiresIn: URL_TTL_SECONDS });
      }
      case 'GET /files/{name}/download-url': {
        const key = objectKey(tenantId, event.pathParameters?.name);
        const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), {
          expiresIn: URL_TTL_SECONDS,
        });
        return json(200, { url, expiresIn: URL_TTL_SECONDS });
      }
      default:
        return json(404, { message: 'Unknown route' });
    }
  } catch (err) {
    if (err instanceof InvalidInputError) return json(400, { message: err.message });
    console.error(err);
    return json(500, { message: 'Internal error' });
  }
}
