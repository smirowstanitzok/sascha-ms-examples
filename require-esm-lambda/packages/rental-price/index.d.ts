export type Tariff = 'city' | 'ebike' | 'cargo';
export declare function priceInCents(hours: number, tariff: Tariff): number;
declare const _default: { priceInCents: typeof priceInCents };
export default _default;
