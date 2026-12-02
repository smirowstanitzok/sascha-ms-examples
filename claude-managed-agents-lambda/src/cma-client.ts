// src/cma-client.ts
// Small client for the Claude Managed Agents API on Amazon Bedrock.
// Signs every request with SigV4 (service "bedrock") and the Lambda function's role credentials.
import { SignatureV4 } from "@smithy/signature-v4";
import { Sha256 } from "@aws-crypto/sha256-js";
import { defaultProvider } from "@aws-sdk/credential-provider-node";

const region = process.env.AWS_REGION ?? "eu-central-1";
const host = `bedrock.${region}.amazonaws.com`;
const basePath = "/anthropic/v1";

const signer = new SignatureV4({
  service: "bedrock",
  region,
  credentials: defaultProvider(),
  sha256: Sha256,
});

export class CmaError extends Error {
  readonly status: number;
  readonly body: string;
  constructor(status: number, body: string) {
    super(`Claude Managed Agents API responded with ${status}: ${body.slice(0, 300)}`);
    this.status = status;
    this.body = body;
  }
}

export async function cma<T>(
  method: "GET" | "POST" | "DELETE",
  route: string,
  body?: unknown,
  query: Record<string, string> = {},
): Promise<T> {
  const path = `${basePath}/${route}`;
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const signed = await signer.sign({
    method,
    protocol: "https:",
    hostname: host,
    path,
    query,
    headers: {
      host,
      "content-type": "application/json",
      "anthropic-version": "2023-06-01",
      "anthropic-beta": "managed-agents-2026-04-01",
    },
    body: payload,
  });

  const qs = new URLSearchParams(query).toString();
  const url = `https://${host}${path}${qs ? `?${qs}` : ""}`;
  // fetch sets the host header itself, but it is part of the signature.
  const { host: _host, ...headers } = signed.headers as Record<string, string>;
  const res = await fetch(url, {
    method,
    headers,
    body: payload,
  });
  const text = await res.text();
  if (!res.ok) throw new CmaError(res.status, text);
  return (text ? JSON.parse(text) : {}) as T;
}

// The types only contain the fields this example reads.
export interface SessionEvent {
  id: string;
  type: string;
  name?: string;
  input?: Record<string, unknown>;
  custom_tool_use_id?: string;
  content?: Array<{ type: string; text?: string }>;
  stop_reason?: { type: "end_turn" | "requires_action" | "retries_exhausted" };
}

export async function listAllEvents(sessionId: string): Promise<SessionEvent[]> {
  const events: SessionEvent[] = [];
  let page: string | undefined;
  do {
    const query: Record<string, string> = { limit: "1000" };
    if (page) query.page = page;
    const res = await cma<{ data: SessionEvent[]; next_page?: string }>(
      "GET",
      `sessions/${sessionId}/events`,
      undefined,
      query,
    );
    events.push(...res.data);
    page = res.next_page ?? undefined;
  } while (page);
  return events;
}
