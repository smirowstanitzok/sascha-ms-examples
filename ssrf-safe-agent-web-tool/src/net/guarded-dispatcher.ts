// src/net/guarded-dispatcher.ts
import { Agent } from 'undici';
import { lookup as dnsLookup, type LookupAddress } from 'node:dns';
import { isBlockedAddress } from './blocked';

export class BlockedAddressError extends Error {
  constructor(public readonly host: string, public readonly address: string) {
    super(`Blocked address for ${host}`);
    this.name = 'BlockedAddressError';
  }
}

type Resolver = typeof dnsLookup;
type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | LookupAddress[],
  family?: number,
) => void;

export interface GuardOptions {
  /** Replaceable in tests. */
  isBlocked?: (address: string) => boolean;
  /** Replaceable in tests, e.g. to simulate DNS rebinding. */
  resolve?: Resolver;
  connectTimeoutMs?: number;
}

/**
 * Lookup function for the socket: resolves the name and checks EVERY address
 * right before the connection is made. That closes the gap between
 * "checked" and "connected" (DNS rebinding).
 */
export function guardedLookup(opts: GuardOptions = {}) {
  const isBlocked = opts.isBlocked ?? isBlockedAddress;
  const resolve = opts.resolve ?? dnsLookup;

  return (hostname: string, options: { all?: boolean; family?: number }, callback: LookupCallback) => {
    resolve(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, []);
      const list = addresses as LookupAddress[];
      const bad = list.find((a) => isBlocked(a.address));
      if (bad || list.length === 0) {
        return callback(new BlockedAddressError(hostname, bad?.address ?? 'none'), []);
      }
      if (options.all) return callback(null, list);
      callback(null, list[0].address, list[0].family);
    });
  };
}

/** undici dispatcher whose connections only go to allowed addresses. */
export function createGuardedDispatcher(opts: GuardOptions = {}): Agent {
  return new Agent({
    connect: {
      lookup: guardedLookup(opts) as never,
      timeout: opts.connectTimeoutMs ?? 3_000,
    },
    headersTimeout: 5_000,
    bodyTimeout: 5_000,
  });
}
