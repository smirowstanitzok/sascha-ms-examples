// src/handler.ts
import { PassThrough } from 'node:stream';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { streamReport } from './report-stream.ts';
import { sampleRentals } from './sample-data.ts';

const s3 = new S3Client({});
const BUCKET = process.env.REPORT_BUCKET!;
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface ReportEvent {
  month?: string; // "2026-11"; default: previous month
  rows?: number; // only for the demo data
}

function previousMonth(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}

export async function handler(event: ReportEvent = {}) {
  const month = event.month ?? previousMonth();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`Invalid month: ${month}`);
  }
  const [year, mon] = month.split('-').map(Number);
  const key = `reports/rentals-${month}.xlsx`;

  // exceljs writes into the PassThrough, Upload reads from it in parts
  const body = new PassThrough();
  const upload = new Upload({
    client: s3,
    params: { Bucket: BUCKET, Key: key, Body: body, ContentType: XLSX_TYPE },
    queueSize: 2, // at most two 5 MB parts in memory at the same time
  });

  // In a real service this would be a paginated DynamoDB query
  const rentals = sampleRentals(event.rows ?? 20_000, year, mon - 1);

  const [summary] = await Promise.all([streamReport(rentals, body), upload.done()]);

  const downloadUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ResponseContentDisposition: `attachment; filename="rentals-${month}.xlsx"`,
    }),
    { expiresIn: 60 * 60 }, // 1 hour: signed with role credentials, see article
  );

  console.log(JSON.stringify({ msg: 'Report created', key, ...summary }));
  return { key, rows: summary.rows, totalEur: summary.totalEur, downloadUrl };
}
