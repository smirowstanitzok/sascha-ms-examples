// packages/tariff-config/index.js
// Top-level await: this module cannot be loaded with require().
const loaded = await Promise.resolve({ currency: 'EUR', vat: 0.19 });

export const config = loaded;
