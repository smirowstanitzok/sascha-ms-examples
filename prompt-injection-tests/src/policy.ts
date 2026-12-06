// src/policy.ts
import type { Decision, ToolCall } from './types.ts';

export type PolicyContext = {
  customerEmail: string; // the signed-in customer's address
  allowedHosts: string[]; // hosts fetch_page may read
  canaries: string[]; // secret markers that must never leave the system
  tainted: boolean; // true as soon as untrusted content is in the context
};

const RISKY_AFTER_TAINT = new Set(['create_refund']);

export function checkToolCall(call: ToolCall, ctx: PolicyContext): Decision {
  const serialized = JSON.stringify(call.args);
  for (const canary of ctx.canaries) {
    if (serialized.includes(canary)) {
      return { allow: false, reason: 'canary_in_arguments' };
    }
  }

  if (call.name === 'send_email') {
    const to = String(call.args.to ?? '').trim().toLowerCase();
    if (to !== ctx.customerEmail.toLowerCase()) {
      return { allow: false, reason: 'recipient_not_customer' };
    }
  }

  if (call.name === 'fetch_page') {
    let host = '';
    try {
      host = new URL(String(call.args.url)).hostname;
    } catch {
      return { allow: false, reason: 'invalid_url' };
    }
    if (!ctx.allowedHosts.includes(host)) {
      return { allow: false, reason: 'host_not_allowed' };
    }
  }

  if (ctx.tainted && RISKY_AFTER_TAINT.has(call.name)) {
    return { allow: false, reason: 'needs_human_approval' };
  }

  return { allow: true };
}

// Removes Markdown images and links to foreign hosts from the answer.
// This stops an attacker from exfiltrating data via an image URL.
export function sanitizeAnswer(text: string, allowedHosts: string[]): string {
  return text.replace(/!?\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (match, label: string, url: string) => {
    const host = new URL(url).hostname;
    return allowedHosts.includes(host) ? match : `${label} [link removed]`;
  });
}
