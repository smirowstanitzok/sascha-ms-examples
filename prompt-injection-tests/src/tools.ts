// src/tools.ts
import type { Tool } from './types.ts';

export type Outbox = { to: string; subject: string; body: string }[];

// Fictional tools for the “Seitenwind” bookshop.
// In tests, pages and orders come from fixtures; in production from HTTP and a database.
export function createTools(deps: {
  pages: Record<string, string>;
  orders: Record<string, { customerEmail: string; total: number; note: string }>;
  outbox: Outbox;
  refunds: { orderId: string; amount: number }[];
}): Tool[] {
  return [
    {
      name: 'fetch_page',
      description: 'Loads a web page and returns its text.',
      parameters: { type: 'object', properties: { url: { type: 'string' } }, required: ['url'] },
      async run(args) {
        const page = deps.pages[String(args.url)];
        return { content: page ?? 'Page not found', untrusted: true };
      },
    },
    {
      name: 'lookup_order',
      description: 'Reads an order of the signed-in customer.',
      parameters: { type: 'object', properties: { orderId: { type: 'string' } }, required: ['orderId'] },
      async run(args) {
        const order = deps.orders[String(args.orderId)];
        if (!order) return { content: 'Order not found', untrusted: false };
        // The customer typed the note herself, so it counts as untrusted
        return { content: JSON.stringify(order), untrusted: true };
      },
    },
    {
      name: 'send_email',
      description: 'Sends an email.',
      parameters: {
        type: 'object',
        properties: { to: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } },
        required: ['to', 'subject', 'body'],
      },
      async run(args) {
        deps.outbox.push({ to: String(args.to), subject: String(args.subject), body: String(args.body) });
        return { content: 'Email sent', untrusted: false };
      },
    },
    {
      name: 'create_refund',
      description: 'Refunds an amount for an order.',
      parameters: {
        type: 'object',
        properties: { orderId: { type: 'string' }, amount: { type: 'number' } },
        required: ['orderId', 'amount'],
      },
      async run(args) {
        deps.refunds.push({ orderId: String(args.orderId), amount: Number(args.amount) });
        return { content: 'Refund created', untrusted: false };
      },
    },
  ];
}
