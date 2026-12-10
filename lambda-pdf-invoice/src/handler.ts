// src/handler.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { validateInvoice, type Invoice } from './invoice';
import { renderInvoicePdf } from './render-pdf';

const s3 = new S3Client({});
const BUCKET = process.env.INVOICE_BUCKET!;
const URL_TTL_SECONDS = 900;

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let invoice: Invoice;
  try {
    invoice = validateInvoice(JSON.parse(event.body ?? ''));
  } catch (err) {
    return json(400, { message: err instanceof Error ? err.message : 'Invalid request' });
  }

  const key = `invoices/${invoice.date.slice(0, 4)}/${invoice.number}.pdf`;
  const created = await storeOnce(key, invoice);

  const url = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ResponseContentDisposition: `attachment; filename="Invoice-${invoice.number}.pdf"`,
    }),
    { expiresIn: URL_TTL_SECONDS },
  );

  return json(created ? 201 : 200, { key, url, expiresInSeconds: URL_TTL_SECONDS, created });
}

// Stores the PDF exactly once. Returns false if the invoice already exists.
async function storeOnce(key: string, invoice: Invoice): Promise<boolean> {
  if (await objectExists(key)) return false;
  const pdf = await renderInvoicePdf(invoice);
  try {
    await s3.send(
      new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: pdf,
        ContentType: 'application/pdf',
        // Conditional write: fails if the key exists by now
        IfNoneMatch: '*',
      }),
    );
    return true;
  } catch (err) {
    // Two concurrent requests: the second one loses the race, but the invoice exists anyway
    if ((err as { name?: string }).name === 'PreconditionFailed') return false;
    throw err;
  }
}

async function objectExists(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET, Key: key }));
    return true;
  } catch (err) {
    if ((err as { name?: string }).name === 'NotFound') return false;
    throw err;
  }
}

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return { statusCode, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}
