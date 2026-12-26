// vitest.setup.ts
import { fc } from '@fast-check/vitest';

// More runs in CI, stay fast locally
fc.configureGlobal({ numRuns: process.env.CI ? 1000 : 100 });
