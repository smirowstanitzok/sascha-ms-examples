// src/net/blocked.ts
import { BlockList, isIP } from 'node:net';

// Address ranges an agent tool must never reach: loopback, private networks,
// link-local (incl. 169.254.169.254), carrier-grade NAT, multicast and friends.
const blockList = new BlockList();

const v4: Array<[string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];
const v6: Array<[string, number]> = [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['100::', 64],
  ['2001:db8::', 32],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
];

for (const [net, prefix] of v4) blockList.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of v6) blockList.addSubnet(net, prefix, 'ipv6');

/** true if the address must not be contacted. Unknown formats are blocked. */
export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return blockList.check(address, 'ipv4');
  // BlockList also matches IPv4-mapped IPv6 (::ffff:7f00:1) against the IPv4 rules.
  if (family === 6) return blockList.check(address, 'ipv6');
  return true;
}
