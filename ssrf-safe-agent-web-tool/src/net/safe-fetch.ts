// src/net/safe-fetch.ts
import { fetch, type Dispatcher } from 'undici';
import { isIP } from 'node:net';
import { isBlockedAddress } from './blocked';
import { createGuardedDispatcher } from './guarded-dispatcher';

export class UnsafeFetchError extends Error {
  constructor(public readonly reason: string) {
    super(reason);
    this.name = 'UnsafeFetchError';
  }
}

export interface SafeFetchOptions {
  maxBytes?: number;
  maxRedirects?: number;
  timeoutMs?: number;
  allowedContentTypes?: string[];
  allowedPorts?: number[];
  /** Optional: only these hosts (and their subdomains) may be fetched. */
  allowedHosts?: string[];
  dispatcher?: Dispatcher;
  isBlocked?: (address: string) => boolean;
}

export interface SafeFetchResult {
  finalUrl: string;
  status: number;
  contentType: string;
  body: string;
  truncated: boolean;
}

const DEFAULTS = {
  maxBytes: 512 * 1024,
  maxRedirects: 3,
  timeoutMs: 8_000,
  allowedContentTypes: ['text/html', 'text/plain', 'text/markdown', 'application/json'],
  allowedPorts: [80, 443],
};

const defaultDispatcher = createGuardedDispatcher();

/** Checks the shape of a URL. Runs again for every redirect hop. */
export function assertSafeUrl(
  raw: string,
  allowedPorts: number[],
  isBlocked = isBlockedAddress,
  allowedHosts?: string[],
): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeFetchError('invalid URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new UnsafeFetchError(`protocol ${url.protocol} not allowed`);
  }
  if (url.username || url.password) {
    throw new UnsafeFetchError('credentials in URL not allowed');
  }
  const port = url.port ? Number(url.port) : url.protocol === 'https:' ? 443 : 80;
  if (!allowedPorts.includes(port)) {
    throw new UnsafeFetchError(`port ${port} not allowed`);
  }
  if (allowedHosts && !allowedHosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) {
    throw new UnsafeFetchError(`host ${url.hostname} not on allowlist`);
  }
  // IP literals never reach the lookup function, so check them here.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) && isBlocked(host)) {
    throw new UnsafeFetchError('target address not allowed');
  }
  return url;
}

async function readLimited(body: ReadableStream<Uint8Array> | null, maxBytes: number) {
  if (!body) return { text: '', truncated: false };
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (size + value.byteLength > maxBytes) {
      chunks.push(value.subarray(0, maxBytes - size));
      truncated = true;
      await reader.cancel();
      break;
    }
    chunks.push(value);
    size += value.byteLength;
  }
  return { text: Buffer.concat(chunks).toString('utf8'), truncated };
}

export async function safeFetch(rawUrl: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const cfg = { ...DEFAULTS, ...options };
  const dispatcher = options.dispatcher ?? defaultDispatcher;
  const signal = AbortSignal.timeout(cfg.timeoutMs);

  let url = assertSafeUrl(rawUrl, cfg.allowedPorts, options.isBlocked, options.allowedHosts);

  for (let hop = 0; hop <= cfg.maxRedirects; hop++) {
    const res = await fetch(url, {
      dispatcher,
      redirect: 'manual',
      signal,
      headers: { 'user-agent': 'library-assistant/1.0', accept: cfg.allowedContentTypes.join(', ') },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      await res.body?.cancel();
      if (!location) throw new UnsafeFetchError('redirect without location');
      // Each hop is checked like a new URL.
      url = assertSafeUrl(
        new URL(location, url).toString(),
        cfg.allowedPorts,
        options.isBlocked,
        options.allowedHosts,
      );
      continue;
    }

    const contentType = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!cfg.allowedContentTypes.includes(contentType)) {
      await res.body?.cancel();
      throw new UnsafeFetchError(`content type ${contentType || 'unknown'} not allowed`);
    }
    const declared = Number(res.headers.get('content-length') ?? '0');
    if (declared > cfg.maxBytes * 4) {
      await res.body?.cancel();
      throw new UnsafeFetchError('response too large');
    }

    const { text, truncated } = await readLimited(res.body as ReadableStream<Uint8Array> | null, cfg.maxBytes);
    return { finalUrl: url.toString(), status: res.status, contentType, body: text, truncated };
  }
  throw new UnsafeFetchError('too many redirects');
}
