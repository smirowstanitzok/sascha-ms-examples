// src/handlers/link-preview.ts
import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda';
import { safeFetch, UnsafeFetchError } from '../net/safe-fetch';

function meta(html: string, name: string): string | undefined {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*content=["']([^"']*)["']`, 'i');
  return html.match(re)?.[1]?.trim().slice(0, 300);
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => {
  let url: unknown;
  try {
    url = JSON.parse(event.body ?? '{}').url;
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'invalid JSON' }) };
  }
  if (typeof url !== 'string') {
    return { statusCode: 400, body: JSON.stringify({ error: 'url missing' }) };
  }
  try {
    // A preview only needs the head of the page: 256 KB is plenty.
    const page = await safeFetch(url, { maxBytes: 256 * 1024, allowedContentTypes: ['text/html'] });
    const title = meta(page.body, 'og:title') ?? page.body.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim();
    return {
      statusCode: 200,
      body: JSON.stringify({ url: page.finalUrl, title, description: meta(page.body, 'og:description') }),
    };
  } catch (err) {
    const blocked = err instanceof UnsafeFetchError || (err as Error).name === 'BlockedAddressError'
      || (err as { cause?: Error }).cause?.name === 'BlockedAddressError';
    console.warn(JSON.stringify({ msg: 'preview failed', blocked, error: (err as Error).name }));
    return { statusCode: blocked ? 422 : 502, body: JSON.stringify({ error: 'preview not possible' }) };
  }
};
