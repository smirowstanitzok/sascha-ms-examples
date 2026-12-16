// src/types.ts
// Input event of the Reply action (same shape as SES email receiving)
export interface ReplyEngineEvent {
  Records: Array<{
    eventSource: 'aws:ses';
    eventVersion: string;
    ses: {
      mail: Record<string, unknown>;
      receipt: Record<string, unknown>;
      content?: string; // full MIME message, untrusted
      previousReplies?: Array<{ messageId: string; sentAt: string; body: string }>;
    };
  }>;
}

export type Disposition = 'REPLY' | 'NO_REPLY' | 'CLOSE_CONVERSATION' | 'STOP';

export type ContextValue = string | number | boolean;

export interface ReplyEngineResponse {
  disposition: Disposition;
  body?: { text?: string; html?: string };
  subject?: string;
  context?: Record<string, ContextValue>;
}

export interface IncomingMail {
  from: string;
  subject: string;
  text: string;
  conversationId?: string;
  // Values from the X-SES-CONTEXT-* headers, keys in lowercase
  context: Record<string, string>;
}

export interface Booking {
  bookingRef: string;
  customerEmail: string;
  status: 'confirmed' | 'picked_up' | 'cancelled';
  pickupDate: string; // ISO date, e.g. 2027-04-12
  station: string;
}
