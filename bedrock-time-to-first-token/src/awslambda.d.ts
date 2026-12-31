// src/awslambda.d.ts
import type { Writable } from 'node:stream';
import type { Context } from 'aws-lambda';

// Types for the global helpers provided by the Lambda Node.js runtime
declare global {
  namespace awslambda {
    interface HttpResponseMetadata {
      statusCode?: number;
      headers?: Record<string, string>;
    }
    class HttpResponseStream {
      static from(stream: Writable, metadata: HttpResponseMetadata): Writable;
    }
    function streamifyResponse<TEvent>(
      handler: (event: TEvent, responseStream: Writable, context: Context) => Promise<void>,
    ): unknown;
  }
}

export {};
