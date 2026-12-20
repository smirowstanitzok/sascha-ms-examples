// src/handler-tla.ts
// Wrong on purpose: tariff-config uses top-level await.
import { config } from 'tariff-config';

export const handler = async () => ({ currency: config.currency });
