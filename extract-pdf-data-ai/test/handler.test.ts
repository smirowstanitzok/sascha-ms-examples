// test/handler.test.ts
import { describe, expect, it } from 'vitest';
import { istPdf, s3KeyDekodieren } from '../src/handler.js';

describe('helper functions in the handler', () => {
  it('decodes spaces and umlauts from the S3 event', () => {
    expect(s3KeyDekodieren('eingang/Delivery+note+M%C3%BChle+December.pdf')).toBe(
      'eingang/Delivery note Mühle December.pdf',
    );
  });

  it('detects PDFs by their first bytes instead of the extension', () => {
    expect(istPdf(new TextEncoder().encode('%PDF-1.7 ...'))).toBe(true);
    expect(istPdf(new TextEncoder().encode('<html>not a pdf</html>'))).toBe(false);
  });
});
