// src/encoding.ts
import { Transform, type TransformCallback } from 'node:stream';

export type CsvEncoding = 'utf-8' | 'windows-1252';

// Decide after this many bytes at the latest, even if only ASCII has arrived
const MAX_SNIFF_BYTES = 64 * 1024;

export function hasUtf8Bom(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
}

/**
 * Detects the encoding from the first bytes of a file.
 * Returns undefined as long as there are not enough bytes to decide.
 */
export function sniffEncoding(bytes: Uint8Array, isEnd: boolean): CsvEncoding | undefined {
  if (hasUtf8Bom(bytes)) return 'utf-8';

  const firstNonAscii = bytes.findIndex((b) => b > 0x7f);
  if (firstNonAscii === -1) {
    // Only ASCII so far: identical in both encodings
    return isEnd || bytes.length >= MAX_SNIFF_BYTES ? 'utf-8' : undefined;
  }

  // A UTF-8 character has at most 4 bytes, so we need that many from this position
  if (!isEnd && bytes.length < firstNonAscii + 4) return undefined;

  try {
    // stream: true holds back a truncated character at the end instead of throwing
    new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: !isEnd });
    return 'utf-8';
  } catch {
    return 'windows-1252';
  }
}

/** Transform stream: bytes in, correctly decoded text out. */
export class ExcelTextDecoder extends Transform {
  detectedEncoding: CsvEncoding | undefined;
  #decoder: TextDecoder | undefined;
  #pending: Buffer[] = [];

  constructor() {
    super({ encoding: 'utf8' });
  }

  override _transform(chunk: Buffer, _enc: BufferEncoding, callback: TransformCallback): void {
    if (this.#decoder) {
      this.#emit(chunk, true, callback);
      return;
    }
    this.#pending.push(chunk);
    const head = Buffer.concat(this.#pending);
    const encoding = sniffEncoding(head, false);
    if (!encoding) {
      callback();
      return;
    }
    this.#start(encoding);
    this.#emit(head, true, callback);
  }

  override _flush(callback: TransformCallback): void {
    if (!this.#decoder) {
      const head = Buffer.concat(this.#pending);
      this.#start(sniffEncoding(head, true) ?? 'utf-8');
      this.#emit(head, false, callback);
      return;
    }
    this.#emit(new Uint8Array(0), false, callback);
  }

  #start(encoding: CsvEncoding): void {
    this.detectedEncoding = encoding;
    this.#pending = [];
    // fatal only for UTF-8: every byte is valid in windows-1252
    this.#decoder = new TextDecoder(encoding, { fatal: encoding === 'utf-8' });
  }

  #emit(bytes: Uint8Array, stream: boolean, callback: TransformCallback): void {
    try {
      const text = this.#decoder!.decode(bytes, { stream });
      if (text) this.push(text);
      callback();
    } catch {
      callback(
        new Error(
          'The file starts like UTF-8 but contains invalid bytes later on. ' +
            'Probably mixed encoding – please export again as "CSV UTF-8".',
        ),
      );
    }
  }
}
